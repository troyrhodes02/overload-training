import AVFoundation
import VideoToolbox
import CoreImage
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Pitch 28 R1: the macOS harness for ios/CardVideoComposer.swift (run
// ./run.sh). It writes test clips, composes cards from them, and checks the
// output's size, codec, sound, length, orientation, crop, and overlay.

func fail(_ s: String) -> Never { print("FAIL", s); exit(1) }
var failures = 0
setvbuf(stdout, nil, _IOLBF, 0)
func check(_ name: String, _ ok: Bool, _ detail: String = "") {
  print(ok ? "PASS" : "FAIL", name, detail); if !ok { failures += 1 }
}

/// A clip whose buffers are `w`×`h`: left half red, right half blue, and a
/// frame-number stripe; `transform` sets the track's preferredTransform.
/// R5: from `greenAfter` seconds on, the left half is green instead of red,
/// so a frame's color tells which part of the source it came from.
func makeClip(_ url: URL, w: Int, h: Int, seconds: Double, transform: CGAffineTransform, hdr: Bool = false,
              greenAfter: Double? = nil) async throws {
  try? FileManager.default.removeItem(at: url)
  let writer = try AVAssetWriter(outputURL: url, fileType: .mov)
  var settings: [String: Any] = [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h]
  if hdr {
    // What an iPhone records by default: HEVC tagged BT.2020 HLG (10-bit
    // input from 10-bit buffers below).
    settings[AVVideoCodecKey] = AVVideoCodecType.hevc
    settings[AVVideoCompressionPropertiesKey] = [AVVideoProfileLevelKey: kVTProfileLevel_HEVC_Main10_AutoLevel]
    settings[AVVideoColorPropertiesKey] = [
      AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_2020,
      AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_2100_HLG,
      AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_2020]
  }
  let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
  input.transform = transform
  let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: hdr ? kCVPixelFormatType_ARGB2101010LEPacked : kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
  writer.add(input)
  if !writer.startWriting() { fail("writer start \(String(describing: writer.error))") }
  writer.startSession(atSourceTime: .zero)
  let frames = Int(seconds * 30)
  for i in 0..<frames {
    while !input.isReadyForMoreMediaData { try await Task.sleep(nanoseconds: 1_000_000) }
    var pb: CVPixelBuffer?
    if let pool = adaptor.pixelBufferPool {
      CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
    } else {
      CVPixelBufferCreate(nil, w, h, hdr ? kCVPixelFormatType_ARGB2101010LEPacked : kCVPixelFormatType_32BGRA, nil, &pb)
    }
    let buf = pb!
    CVPixelBufferLockBaseAddress(buf, [])
    let base = CVPixelBufferGetBaseAddress(buf)!.assumingMemoryBound(to: UInt8.self)
    let row = CVPixelBufferGetBytesPerRow(buf)
    let green = greenAfter.map { Double(i) / 30 >= $0 } ?? false
    for y in 0..<h { for x in 0..<w {
      let p = base + y * row + x * 4
      let red = x < w / 2
      if hdr {
        // l10r: 2-bit alpha, then 10-bit R, G, B, little-endian.
        let r: UInt32 = red ? 1023 : 0, b: UInt32 = red ? 0 : 1023
        let v: UInt32 = (3 << 30) | (r << 20) | b
        p.withMemoryRebound(to: UInt32.self, capacity: 1) { $0.pointee = v.littleEndian }
      } else {
        if red && green { p[0] = 0; p[1] = 255; p[2] = 0; p[3] = 255; continue }
        p[0] = red ? 0 : 255; p[1] = 0; p[2] = red ? 255 : 0; p[3] = 255
      }
    } }
    CVPixelBufferUnlockBaseAddress(buf, [])
    adaptor.append(buf, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: 30))
  }
  input.markAsFinished()
  await writer.finishWriting()
  if writer.status != .completed { fail("writer \(String(describing: writer.error))") }
}

/// Transparent 1080×1920 overlay: a green "brand" block at the top left and
/// a white "text" block near the bottom, in top-left image coordinates.
func makeOverlay(_ url: URL) {
  let W = 1080, H = 1920
  let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.clear(CGRect(x: 0, y: 0, width: W, height: H))
  // CGContext is bottom-left: top-left y=240..300 → cg y = H-300 .. H-240
  ctx.setFillColor(CGColor(red: 0, green: 1, blue: 0, alpha: 1))
  ctx.fill(CGRect(x: 96, y: H - 300, width: 300, height: 60))
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 96, y: H - 1640, width: 888, height: 120))
  let img = ctx.makeImage()!
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, img, nil); CGImageDestinationFinalize(dest)
}

/// RGB at a top-left pixel of the frame at `t` seconds.
func pixel(_ url: URL, at t: Double, _ x: Int, _ y: Int) async throws -> (Int, Int, Int) {
  let gen = AVAssetImageGenerator(asset: AVURLAsset(url: url))
  gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
  let (img, _) = try await gen.image(at: CMTime(seconds: t, preferredTimescale: 600))
  let ctx = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  // draw so that image pixel (x, y top-left) lands on (0,0)
  ctx.draw(img, in: CGRect(x: -x, y: -(img.height - 1 - y), width: img.width, height: img.height))
  let d = ctx.data!.assumingMemoryBound(to: UInt8.self)
  return (Int(d[0]), Int(d[1]), Int(d[2]))
}
func isColor(_ c: (Int, Int, Int), _ r: Int, _ g: Int, _ b: Int) -> Bool {
  abs(c.0 - r) < 60 && abs(c.1 - g) < 60 && abs(c.2 - b) < 60
}

let dir = URL(fileURLWithPath: CommandLine.arguments[1])
let overlay = dir.appendingPathComponent("overlay.png"); makeOverlay(overlay)

struct Case { let name: String; let w: Int; let h: Int; let seconds: Double; let t: CGAffineTransform; var hdr = false; var audio = false }
// iPhone portrait: landscape buffers rotated 90° (left of buffer = top of picture).
let rot90 = CGAffineTransform(a: 0, b: 1, c: -1, d: 0, tx: 1080, ty: 0)
let cases = [
  Case(name: "portrait-rotated", w: 1920, h: 1080, seconds: 3, t: rot90),
  Case(name: "landscape", w: 1920, h: 1080, seconds: 3, t: .identity),
  Case(name: "portrait-plain-4k-ish", w: 1440, h: 2560, seconds: 2, t: .identity),
  Case(name: "long", w: 640, h: 1136, seconds: 40, t: .identity),
  Case(name: "hdr-hevc-rotated", w: 1920, h: 1080, seconds: 3, t: rot90, hdr: true),
  Case(name: "with-audio", w: 1080, h: 1920, seconds: 3, t: .identity, audio: true),
]

/// The clip with the harness's spoken audio track added (like a camera clip).
func addAudio(_ video: URL, _ out: URL) async throws {
  let audioURL = dir.appendingPathComponent("speech.aiff")
  let comp = AVMutableComposition()
  let v = AVURLAsset(url: video), a = AVURLAsset(url: audioURL)
  let vt = try await v.loadTracks(withMediaType: .video)[0]
  let dur = try await v.load(.duration)
  let cv = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
  try cv.insertTimeRange(CMTimeRange(start: .zero, duration: dur), of: vt, at: .zero)
  let at = try await a.loadTracks(withMediaType: .audio)[0]
  let adur = try await a.load(.duration)
  let ca = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)!
  try ca.insertTimeRange(CMTimeRange(start: .zero, duration: CMTimeMinimum(dur, adur)), of: at, at: .zero)
  try? FileManager.default.removeItem(at: out)
  let s = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetPassthrough)!
  s.outputURL = out; s.outputFileType = .mov
  await s.export()
  if s.status != .completed { fail("audio mux \(String(describing: s.error))") }
  let tracks = try await AVURLAsset(url: out).loadTracks(withMediaType: .audio)
  if tracks.isEmpty { fail("audio mux produced no audio track") }
}
for c in cases {
  var src = dir.appendingPathComponent("\(c.name).mov")
  try await makeClip(src, w: c.w, h: c.h, seconds: c.seconds, transform: c.t, hdr: c.hdr)
  if c.audio {
    let muxed = dir.appendingPathComponent("\(c.name)-audio.mov")
    try await addAudio(src, muxed)
    src = muxed
  }
  let out = dir.appendingPathComponent("\(c.name)-card.mp4")
  var last: Float = 0
  let started = Date()
  let r = try await CardVideoComposer().export(CardVideoOptions(source: src, overlay: overlay, output: out)) { last = $0 }
  let asset = AVURLAsset(url: out)
  let vt = try await asset.loadTracks(withMediaType: .video)
  let at = try await asset.loadTracks(withMediaType: .audio)
  let size = try await vt[0].load(.naturalSize)
  let fmt = try await vt[0].load(.formatDescriptions)
  let codec = fmt.first.map { CMFormatDescriptionGetMediaSubType($0) }
  let dur = CMTimeGetSeconds(try await asset.load(.duration))
  check("\(c.name) 1080x1920 H.264, silent", size.width == 1080 && size.height == 1920 && codec == kCMVideoCodecType_H264 && at.isEmpty,
        "\(size) codec=\(codec.map { String(format: "%08x", $0) } ?? "-") audio=\(at.count)")
  let transfer = fmt.first.flatMap { CMFormatDescriptionGetExtension($0, extensionKey: kCMFormatDescriptionExtension_TransferFunction) as? String }
  check("\(c.name) SDR Rec. 709", transfer == nil || transfer == (kCMFormatDescriptionTransferFunction_ITU_R_709_2 as String), "transfer=\(transfer ?? "untagged")")
  if c.hdr {
    let sfmt = try await AVURLAsset(url: src).loadTracks(withMediaType: .video)[0].load(.formatDescriptions)
    let scodec = sfmt.first.map { CMFormatDescriptionGetMediaSubType($0) }
    let stransfer = sfmt.first.flatMap { CMFormatDescriptionGetExtension($0, extensionKey: kCMFormatDescriptionExtension_TransferFunction) as? String }
    check("hdr source is HEVC HLG", scodec == kCMVideoCodecType_HEVC && stransfer == (kCMFormatDescriptionTransferFunction_ITU_R_2100_HLG as String), "\(stransfer ?? "-")")
  }
  check("\(c.name) duration", abs(dur - min(c.seconds, 30)) < 0.2, "\(dur)s (export took \(String(format: "%.1f", Date().timeIntervalSince(started)))s, progress \(last))")
  for t in [0.2, min(c.seconds, 30) - 0.3] {
    let brand = try await pixel(out, at: t, 200, 270)
    let text = try await pixel(out, at: t, 540, 1580)
    check("\(c.name) overlay at \(t)s", isColor(brand, 0, 255, 0) && isColor(text, 255, 255, 255), "brand \(brand) text \(text)")
  }
  if c.t != .identity {
    let top = try await pixel(out, at: 1, 540, 100), bottom = try await pixel(out, at: 1, 540, 1800)
    check("rotated: upright (red top, blue bottom)", isColor(top, 255, 0, 0) && isColor(bottom, 0, 0, 255), "top \(top) bottom \(bottom)")
  } else {
    let left = try await pixel(out, at: 1, 300, 960), right = try await pixel(out, at: 1, 800, 960)
    check("\(c.name): cover, centered, unstretched (red | blue at center)", isColor(left, 255, 0, 0) && isColor(right, 0, 0, 255), "left \(left) right \(right)")
  }
}
// R3 (RD-57, RD-61): the placement rules match the JavaScript renderer's,
// case for case (the web's unit tests read the same fixtures).
struct FixtureFraming: Decodable { let mode: String; let zoom: Double; let x: Double; let y: Double; let flip: Bool }
struct FixtureExpected: Decodable { let left: Double; let top: Double; let width: Double; let height: Double; let flip: Bool; let covers: Bool }
struct Fixture: Decodable { let name: String; let width: Double; let height: Double; let framing: FixtureFraming; let expected: FixtureExpected }
let fixtures = try JSONDecoder().decode([Fixture].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2])))
check("framing fixtures present", fixtures.count >= 9, "\(fixtures.count)")
for f in fixtures {
  let p = placeCardMedia(width: f.width, height: f.height,
    framing: CardFraming(mode: f.framing.mode, zoom: f.framing.zoom, x: f.framing.x, y: f.framing.y, flip: f.framing.flip))
  let e = f.expected
  let ok = abs(p.left - e.left) < 0.01 && abs(p.top - e.top) < 0.01 && abs(p.width - e.width) < 0.01
    && abs(p.height - e.height) < 0.01 && p.flip == e.flip && p.covers == e.covers
  check("placement parity: \(f.name)", ok, "\(p)")
}

// The clip's size as it plays: a portrait-recorded clip reads 1080×1920.
let rotatedInfo = try await cardVideoInfo(dir.appendingPathComponent("portrait-rotated.mov"))
check("videoInfo: rotated clip is portrait 1080x1920, 3 s",
  rotatedInfo.width == 1080 && rotatedInfo.height == 1920 && abs(rotatedInfo.seconds - 3) < 0.1, "\(rotatedInfo)")
let landscapeInfo = try await cardVideoInfo(dir.appendingPathComponent("landscape.mov"))
check("videoInfo: landscape clip 1920x1080", landscapeInfo.width == 1920 && landscapeInfo.height == 1080, "\(landscapeInfo)")

/// Export a clip (by default the landscape one: red left half, blue right)
/// with a framing.
func framed(_ name: String, _ f: CardFraming, source: String = "landscape") async throws -> URL {
  let out = dir.appendingPathComponent("framed-\(name).mp4")
  var o = CardVideoOptions(source: dir.appendingPathComponent("\(source).mov"), overlay: overlay, output: out)
  o.framing = f
  _ = try await CardVideoComposer().export(o) { _ in }
  return out
}
// Flip mirrors the frames: blue now on the left, red on the right.
let flipped = try await framed("flip", CardFraming(flip: true))
for t in [0.2, 2.5] {
  let l = try await pixel(flipped, at: t, 300, 960), r = try await pixel(flipped, at: t, 800, 960)
  check("flip mirrors every frame at \(t)s (blue | red)", isColor(l, 0, 0, 255) && isColor(r, 255, 0, 0), "left \(l) right \(r)")
  let brand = try await pixel(flipped, at: t, 200, 270)
  check("flip leaves the overlay unflipped at \(t)s", isColor(brand, 0, 255, 0), "brand \(brand)")
}
// Moved right by 500: the red half now reaches past x = 1000.
let moved = try await framed("moved", CardFraming(x: 500))
let movedPx = try await pixel(moved, at: 1, 800, 960)
check("position moves the frames (red at x 800)", isColor(movedPx, 255, 0, 0), "\(movedPx)")
// Fit: the whole 16:9 frame in the middle, the backdrop above and below.
let fit = try await framed("fit", CardFraming(mode: "fit"))
let above = try await pixel(fit, at: 1, 540, 200), inside = try await pixel(fit, at: 1, 300, 960)
let insideRight = try await pixel(fit, at: 1, 800, 960)
check("fit: backdrop above, whole frame inside", isColor(above, 11, 11, 12) && isColor(inside, 255, 0, 0) && isColor(insideRight, 0, 0, 255),
  "above \(above) left \(inside) right \(insideRight)")
// Zoom 2 about the center: the red/blue edge stays at the center.
let zoomed = try await framed("zoom", CardFraming(zoom: 2))
let zl = try await pixel(zoomed, at: 1, 500, 960), zr = try await pixel(zoomed, at: 1, 580, 960)
check("zoom keeps the center (red | blue at 540)", isColor(zl, 255, 0, 0) && isColor(zr, 0, 0, 255), "\(zl) \(zr)")
// Review R3: checks that aren't symmetric top to bottom or about the center,
// so a sign error in the vertical placement or the flip's pivot fails.
// Fit moved up 500: the 607.5-px band spans y 156-764, not 656-1264.
let fitUp = try await framed("fit-up", CardFraming(mode: "fit", y: -500))
let upIn = try await pixel(fitUp, at: 1, 300, 460), upOut = try await pixel(fitUp, at: 1, 300, 1000)
check("fit moved up: the band is above the center", isColor(upIn, 255, 0, 0) && isColor(upOut, 11, 11, 12), "y460 \(upIn) y1000 \(upOut)")
// Moved right 500 and flipped: mirrored about the clip's own center (x 1040),
// so blue is left of it and red right of it.
let flipMoved = try await framed("flip-moved", CardFraming(x: 500, flip: true))
let fmL = try await pixel(flipMoved, at: 1, 800, 960), fmR = try await pixel(flipMoved, at: 1, 1065, 960)
check("flip pivots on the moved clip (blue at 800, red at 1065)", isColor(fmL, 0, 0, 255) && isColor(fmR, 255, 0, 0), "\(fmL) \(fmR)")
// A rotated (portrait) clip, zoomed 2 and moved down 300: its red/blue
// boundary moves from y 960 to 1260, upright.
let rotMoved = try await framed("rotated-moved", CardFraming(zoom: 2, y: 300), source: "portrait-rotated")
let rmA = try await pixel(rotMoved, at: 1, 540, 1150), rmB = try await pixel(rotMoved, at: 1, 540, 1370)
check("rotated clip framed: boundary moved down to 1260", isColor(rmA, 255, 0, 0) && isColor(rmB, 0, 0, 255), "y1150 \(rmA) y1370 \(rmB)")

// R4 (RD-68, RD-73): a real overlay from the shared renderer, Panel at
// "top right" (made in Chrome from packages/shared/src/cards/render.ts; see
// run.sh). The composer lays it over every frame untouched, so the text sits
// exactly where the renderer put it: its solid white pixels are white on
// the exported frames, and the frame below the panel is the clip.
if CommandLine.arguments.count > 3 {
  let png = URL(fileURLWithPath: CommandLine.arguments[3])
  guard let isrc = CGImageSourceCreateWithURL(png as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(isrc, 0, nil) else { fail("overlay fixture") }
  let w = img.width, h = img.height
  var px = [UInt8](repeating: 0, count: w * h * 4)
  let bctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  bctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
  // Solid white text cores (rows top-down in the bitmap's memory).
  var solid: [(Int, Int)] = []
  for y in stride(from: 0, to: h, by: 3) { for x in stride(from: 0, to: w, by: 3) {
    let i = (y * w + x) * 4
    if px[i + 3] == 255 && px[i] >= 250 && px[i + 1] >= 250 && px[i + 2] >= 250 { solid.append((x, y)) }
  } }
  check("renderer overlay: 1080x1920 with text", w == 1080 && h == 1920 && solid.count > 200, "\(w)x\(h) solid \(solid.count)")
  let lowest = solid.map { $0.1 }.max() ?? 0, leftmost = solid.map { $0.0 }.min() ?? 0
  check("renderer overlay: the text is at the top right", lowest < 700 && leftmost > 400, "lowest y \(lowest), leftmost x \(leftmost)")
  let out = dir.appendingPathComponent("positioned.mp4")
  var o = CardVideoOptions(source: dir.appendingPathComponent("landscape.mov"), overlay: png, output: out)
  o.framing = CardFraming(zoom: 1.4, x: -120, flip: true)
  _ = try await CardVideoComposer().export(o) { _ in }
  let samples = stride(from: 0, to: solid.count, by: max(1, solid.count / 12)).map { solid[$0] }
  for t in [0.2, 1.5] {
    var off: [String] = []
    for (x, y) in samples {
      let c = try await pixel(out, at: t, x, y)
      if !isColor(c, 255, 255, 255) { off.append("(\(x),\(y)) \(c)") }
    }
    check("positioned overlay: \(samples.count) text pixels white at \(t)s", off.isEmpty, off.joined(separator: " "))
    let below = try await pixel(out, at: t, 540, 1500)
    check("positioned overlay: the frame below the panel is the clip at \(t)s", !isColor(below, 255, 255, 255) && !isColor(below, 11, 11, 12), "\(below)")
  }
}

// R5 Step 1 (RD-74, RD-76): the installed exporter, given the values the
// JavaScript now sends, makes the whole 47 s clip, the first 60 s of a 72 s
// one, and a range from 0:00 that ends early. No native change is needed.
for (name, seconds, maxSeconds, expected) in [
  ("r5-47-whole", 47.0, 47.5, 47.0),
  ("r5-72-first-60", 72.0, 60.0, 60.0),
  ("r5-47-to-24.5", 47.0, 24.5, 24.5),
] {
  let src = dir.appendingPathComponent("\(name).mov")
  try await makeClip(src, w: 640, h: 1136, seconds: seconds, transform: .identity)
  let out = dir.appendingPathComponent("\(name)-card.mp4")
  var o = CardVideoOptions(source: src, overlay: overlay, output: out)
  o.maxSeconds = maxSeconds
  let r = try await CardVideoComposer().export(o) { _ in }
  let dur = CMTimeGetSeconds(try await AVURLAsset(url: out).load(.duration))
  check("\(name) duration", abs(dur - expected) < 0.2 && abs(r.seconds - expected) < 0.2, "\(dur)s result \(r.seconds)s")
  let brand = try await pixel(out, at: expected - 0.3, 200, 270)
  check("\(name) overlay on the last frames", isColor(brand, 0, 255, 0), "\(brand)")
}

// R5 Step 2 (RD-79): a start time. A 10 s clip, red on the left for its
// first 5 s and green after; each range must hold exactly its part.
let ranged = dir.appendingPathComponent("r5-ranged.mov")
try await makeClip(ranged, w: 640, h: 1136, seconds: 10, transform: .identity, greenAfter: 5)
for (name, start, maxSeconds, expected, samples) in [
  ("r5-start-6-for-3", 6.0, 3.0, 3.0, [(0.05, "green"), (2.9, "green")]),
  ("r5-start-2-for-2", 2.0, 2.0, 2.0, [(0.05, "red"), (1.9, "red")]),
  ("r5-across-4.5-for-1.5", 4.5, 1.5, 1.5, [(0.2, "red"), (1.2, "green")]),
  ("r5-start-8-to-end", 8.0, 60.0, 2.0, [(0.05, "green"), (1.9, "green")]),
] {
  let out = dir.appendingPathComponent("\(name).mp4")
  var o = CardVideoOptions(source: ranged, overlay: overlay, output: out)
  o.startSeconds = start; o.maxSeconds = maxSeconds
  let r = try await CardVideoComposer().export(o) { _ in }
  let dur = CMTimeGetSeconds(try await AVURLAsset(url: out).load(.duration))
  check("\(name) duration", abs(dur - expected) < 0.1 && abs(r.seconds - expected) < 0.1, "\(dur)s result \(r.seconds)s")
  for (t, color) in samples {
    let c = try await pixel(out, at: t, 300, 960)
    let ok = color == "green" ? isColor(c, 0, 255, 0) : isColor(c, 255, 0, 0)
    check("\(name) \(color) at \(t)s", ok, "\(c)")
  }
  let brand = try await pixel(out, at: expected - 0.2, 200, 270)
  check("\(name) overlay on the last frames", isColor(brand, 0, 255, 0), "\(brand)")
}
for (name, start) in [("r5-start-leaves-under-1s", 9.5), ("r5-start-past-end", 20.0)] {
  var o = CardVideoOptions(source: ranged, overlay: overlay, output: dir.appendingPathComponent("\(name).mp4"))
  o.startSeconds = start; o.maxSeconds = 60
  do { _ = try await CardVideoComposer().export(o) { _ in }; check("\(name) refused", false) }
  catch { check("\(name) refused", (error as? CardVideoError) == .tooShort, "\(error)") }
}
// Cancel mid-range leaves no file.
do {
  let c = CardVideoComposer()
  let out = dir.appendingPathComponent("r5-cancel.mp4")
  var o = CardVideoOptions(source: ranged, overlay: overlay, output: out)
  o.startSeconds = 3; o.maxSeconds = 7
  Task { try await Task.sleep(nanoseconds: 200_000_000); c.cancel() }
  do { _ = try await c.export(o) { _ in }; check("r5 cancel mid-range", false, "completed") }
  catch { check("r5 cancel mid-range leaves no file", (error as? CardVideoError) == .cancelled && !FileManager.default.fileExists(atPath: out.path), "\(error)") }
}

// R5 (RD-79, RD-82): the Trim timeline's frames, upright, small, in order.
func jpegPixel(_ url: URL, fx: Double, fy: Double) -> (Int, Int, Int, Int, Int) {
  let src = CGImageSourceCreateWithURL(url as CFURL, nil)!
  let img = CGImageSourceCreateImageAtIndex(src, 0, nil)!
  let x = Int(Double(img.width) * fx), y = Int(Double(img.height) * fy)
  let ctx = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(img, in: CGRect(x: -x, y: -(img.height - 1 - y), width: img.width, height: img.height))
  let d = ctx.data!.assumingMemoryBound(to: UInt8.self)
  return (Int(d[0]), Int(d[1]), Int(d[2]), img.width, img.height)
}
let frames = dir.appendingPathComponent("progress-card-frames", isDirectory: true)
let thumbs = try await cardVideoThumbnails(ranged, times: [1, 7, 99], maxSide: 160, directory: frames, prefix: "t1")
check("thumbnails: one file per time, in order", thumbs.map { $0.lastPathComponent } == ["t1-0.jpg", "t1-1.jpg", "t1-2.jpg"], "\(thumbs)")
let t0 = jpegPixel(thumbs[0], fx: 0.25, fy: 0.5), t1 = jpegPixel(thumbs[1], fx: 0.25, fy: 0.5), t2 = jpegPixel(thumbs[2], fx: 0.25, fy: 0.5)
check("thumbnails: the frame at each time (red, green, last)", isColor((t0.0, t0.1, t0.2), 255, 0, 0) && isColor((t1.0, t1.1, t1.2), 0, 255, 0) && isColor((t2.0, t2.1, t2.2), 0, 255, 0), "\(t0) \(t1) \(t2)")
check("thumbnails: small (longest side ≤ 160)", max(t0.3, t0.4) <= 160 && t0.4 > t0.3, "\(t0.3)x\(t0.4)")
let rotatedThumbs = try await cardVideoThumbnails(dir.appendingPathComponent("portrait-rotated.mov"), times: [1], maxSide: 160, directory: frames, prefix: "t2")
let top = jpegPixel(rotatedThumbs[0], fx: 0.5, fy: 0.1), bottom = jpegPixel(rotatedThumbs[0], fx: 0.5, fy: 0.9)
check("thumbnails: upright (a rotated clip: red top, blue bottom)", isColor((top.0, top.1, top.2), 255, 0, 0) && isColor((bottom.0, bottom.1, bottom.2), 0, 0, 255) && top.4 > top.3, "\(top) \(bottom)")
do { _ = try await cardVideoThumbnails(overlay, times: [0], maxSide: 160, directory: frames, prefix: "t3"); check("thumbnails: no video refused", false) }
catch { check("thumbnails: no video refused", true, "\(error)") }

// Too short, and cancel.
let short = dir.appendingPathComponent("short.mov")
try await makeClip(short, w: 640, h: 1136, seconds: 0.5, transform: .identity)
do { _ = try await CardVideoComposer().export(CardVideoOptions(source: short, overlay: overlay, output: dir.appendingPathComponent("short.mp4"))) { _ in }; check("too short refused", false) }
catch { check("too short refused", (error as? CardVideoError) == .tooShort, "\(error)") }
let composer = CardVideoComposer()
let cancelOut = dir.appendingPathComponent("cancel.mp4")
Task { try await Task.sleep(nanoseconds: 300_000_000); composer.cancel() }
do { _ = try await composer.export(CardVideoOptions(source: dir.appendingPathComponent("long.mov"), overlay: overlay, output: cancelOut)) { _ in }; check("cancel", false, "completed") }
catch { check("cancel stops and leaves no file", (error as? CardVideoError) == .cancelled && !FileManager.default.fileExists(atPath: cancelOut.path), "\(error)") }
print(failures == 0 ? "ALL PASSED" : "\(failures) FAILED")
exit(failures == 0 ? 0 : 1)
