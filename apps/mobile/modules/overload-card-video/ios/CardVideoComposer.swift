import AVFoundation
import CoreImage
import ImageIO

// Pitch 28 R1 (spec §21.3, RD-29, RD-33). This file has no Expo or UIKit
// imports, so the macOS harness in ../test compiles and tests this exact
// file (`test/run.sh`).

/// Composes a progress-card video: `maxSeconds` of the source from
/// `startSeconds` (R5, RD-79; 0 = its first frame),
/// framed as the lifter chose (R3: Fill or Fit, zoom, position, flip; never
/// stretched), with the transparent card overlay on top of every frame.
/// Silent, SDR (Rec. 709), H.264 MP4. Everything happens on the device:
/// nothing is uploaded.
public enum CardVideoError: Error, Equatable {
  case noVideoTrack
  case unreadableOverlay
  case tooShort
  case exportFailed(String)
  case cancelled
}

/// How the clip sits in the card (Pitch 28 R3, RD-57). The same fields and
/// rules as `CardFraming` and `placeCardMedia` in
/// packages/shared/src/cards/render.ts; `test/framing-fixtures.json` pins both.
public struct CardFraming: Equatable, Sendable {
  public var mode: String = "fill"
  public var zoom: Double = 1
  public var x: Double = 0
  public var y: Double = 0
  public var flip: Bool = false
  public init(mode: String = "fill", zoom: Double = 1, x: Double = 0, y: Double = 0, flip: Bool = false) {
    self.mode = mode; self.zoom = zoom; self.x = x; self.y = y; self.flip = flip
  }
}

public let cardFramingMinZoom: Double = 1
public let cardFramingMaxZoom: Double = 4
/// What shows where a Fit (or moved) clip doesn't reach: CARD_FIT_BACKDROP.
public let cardFitBackdrop = (red: 11.0 / 255, green: 11.0 / 255, blue: 12.0 / 255)

/// Where a `width`×`height` frame lands on the card, in top-left pixels.
public struct CardMediaPlacement: Equatable, Sendable {
  public var left: Double
  public var top: Double
  public var width: Double
  public var height: Double
  public var flip: Bool
  public var covers: Bool
}

private func clamp(_ v: Double, _ lo: Double, _ hi: Double) -> Double { min(hi, max(lo, v)) }
private func finite(_ v: Double, _ fallback: Double) -> Double { v.isFinite ? v : fallback }

/// The shared placement rules (render.ts `clampCardFraming` and
/// `placeCardMedia`): zoom within the limits, and never moved further than
/// the overhang, so Fill never shows an empty edge and Fit never leaves.
public func placeCardMedia(width w: Double, height h: Double, framing f: CardFraming,
                           cardWidth W: Double = 1080, cardHeight H: Double = 1920) -> CardMediaPlacement {
  let fit = f.mode == "fit"
  let zoom = clamp(finite(f.zoom, 1), cardFramingMinZoom, cardFramingMaxZoom)
  guard w > 0, h > 0 else {
    return CardMediaPlacement(left: 0, top: 0, width: 0, height: 0, flip: f.flip, covers: false)
  }
  let base = fit ? min(W / w, H / h) : max(W / w, H / h)
  let dw = w * base * zoom, dh = h * base * zoom
  let maxX = abs(dw - W) / 2, maxY = abs(dh - H) / 2
  let x = clamp(finite(f.x, 0), -maxX, maxX), y = clamp(finite(f.y, 0), -maxY, maxY)
  let left = (W - dw) / 2 + x, top = (H - dh) / 2 + y
  let eps = 0.001
  return CardMediaPlacement(left: left, top: top, width: dw, height: dh, flip: f.flip,
    covers: left <= eps && top <= eps && left + dw >= W - eps && top + dh >= H - eps)
}

/// The transform that puts a frame with extent `e` at `p` in Core Image's
/// bottom-left card space, mirrored about its own center when flipped.
public func placementTransform(extent e: CGRect, placement p: CardMediaPlacement, cardHeight H: CGFloat) -> CGAffineTransform {
  let s = CGFloat(p.width) / e.width
  var t = CGAffineTransform(translationX: -e.minX, y: -e.minY)
    .concatenating(CGAffineTransform(scaleX: s, y: s))
  if p.flip {
    t = t.concatenating(CGAffineTransform(scaleX: -1, y: 1))
      .concatenating(CGAffineTransform(translationX: CGFloat(p.width), y: 0))
  }
  return t.concatenating(CGAffineTransform(
    translationX: CGFloat(p.left), y: H - CGFloat(p.top) - CGFloat(p.height)))
}

/// The clip's size as it plays (its track's orientation applied) and its
/// length: what the preview frames, and what `export` frames, so both use
/// the same numbers (R3, RD-61).
public func cardVideoInfo(_ url: URL) async throws -> (width: Double, height: Double, seconds: Double) {
  let asset = AVURLAsset(url: url)
  guard let track = try await asset.loadTracks(withMediaType: .video).first else {
    throw CardVideoError.noVideoTrack
  }
  let natural = try await track.load(.naturalSize)
  let transform = try await track.load(.preferredTransform)
  let shown = CGRect(origin: .zero, size: natural).applying(transform)
  let duration = try await asset.load(.duration)
  return (Double(abs(shown.width)), Double(abs(shown.height)), CMTimeGetSeconds(duration))
}

public struct CardVideoOptions {
  public var source: URL
  public var overlay: URL
  public var output: URL
  public var width: Int = 1080
  public var height: Int = 1920
  public var fps: Int32 = 30
  public var maxSeconds: Double = 30
  public var minSeconds: Double = 1
  /// R5 (RD-79): where in the source the card video starts.
  public var startSeconds: Double = 0
  public var framing = CardFraming()
  public init(source: URL, overlay: URL, output: URL) {
    self.source = source; self.overlay = overlay; self.output = output
  }
}

public struct CardVideoResult {
  public var output: URL
  public var seconds: Double
}

public final class CardVideoComposer {
  // `cancel()` comes from the JavaScript thread while `export` runs on the
  // concurrency pool: both fields are only touched under the lock.
  private let lock = NSLock()
  private var session: AVAssetExportSession?
  private var cancelled = false
  public init() {}

  public func cancel() {
    lock.lock()
    cancelled = true
    let running = session
    lock.unlock()
    running?.cancelExport()
  }

  private var isCancelled: Bool {
    lock.lock()
    defer { lock.unlock() }
    return cancelled
  }

  public func export(_ o: CardVideoOptions, progress: @escaping (Float) -> Void) async throws -> CardVideoResult {
    guard let src = CGImageSourceCreateWithURL(o.overlay as CFURL, nil),
          let overlayCG = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
      throw CardVideoError.unreadableOverlay
    }
    let W = CGFloat(o.width), H = CGFloat(o.height)
    let frame = CGRect(x: 0, y: 0, width: W, height: H)
    // CIImage(cgImage:) is upright in Core Image's bottom-left space.
    let overlay = CIImage(cgImage: overlayCG)
      .transformed(by: CGAffineTransform(scaleX: W / CGFloat(overlayCG.width), y: H / CGFloat(overlayCG.height)))

    let asset = AVURLAsset(url: o.source)
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw CardVideoError.noVideoTrack
    }
    let duration = try await asset.load(.duration)
    let total = CMTimeGetSeconds(duration)
    // R5 (RD-79): a range inside the clip. A start past the end, or one
    // leaving less than the minimum, is refused rather than moved.
    let start = o.startSeconds.isFinite ? max(0, o.startSeconds) : 0
    let seconds = min(total - start, o.maxSeconds)
    if !(seconds >= o.minSeconds) { throw CardVideoError.tooShort }
    let range = CMTimeRange(start: CMTime(seconds: start, preferredTimescale: 600),
                            duration: CMTime(seconds: seconds, preferredTimescale: 600))

    // Video only: card videos are silent (no audio track is copied).
    let composition = AVMutableComposition()
    guard let videoTrack = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
      throw CardVideoError.exportFailed("track")
    }
    try videoTrack.insertTimeRange(range, of: track, at: .zero)
    videoTrack.preferredTransform = try await track.load(.preferredTransform)

    let b = cardFitBackdrop
    let backdrop = CIImage(color: CIColor(red: b.red, green: b.green, blue: b.blue)).cropped(to: frame)
    let framing = o.framing
    let video = try await AVMutableVideoComposition.videoComposition(with: composition, applyingCIFiltersWithHandler: { request in
      // The source frame arrives with the track's orientation applied.
      let image = request.sourceImage
      let e = image.extent
      let p = placeCardMedia(width: Double(e.width), height: Double(e.height), framing: framing,
                             cardWidth: Double(W), cardHeight: Double(H))
      let placed = image.transformed(by: placementTransform(extent: e, placement: p, cardHeight: H))
      let out = overlay.composited(over: placed.composited(over: backdrop)).cropped(to: frame)
      request.finish(with: out, context: nil)
    })
    video.renderSize = CGSize(width: W, height: H)
    video.frameDuration = CMTime(value: 1, timescale: o.fps)
    // SDR Rec. 709 output, so an HDR (HLG) iPhone clip still exports as
    // 8-bit H.264 that every app and browser plays.
    video.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2
    video.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2
    video.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2

    try? FileManager.default.removeItem(at: o.output)
    guard let session = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else {
      throw CardVideoError.exportFailed("session")
    }
    session.videoComposition = video
    session.outputURL = o.output
    session.outputFileType = .mp4
    session.shouldOptimizeForNetworkUse = true
    lock.lock()
    self.session = session
    let cancelledBeforeStart = cancelled
    lock.unlock()
    if cancelledBeforeStart { throw CardVideoError.cancelled }

    let timer = Task {
      while !Task.isCancelled {
        progress(session.progress)
        try? await Task.sleep(nanoseconds: 150_000_000)
      }
    }
    defer { timer.cancel() }
    await session.export()
    // A cancel that landed just before the export started still counts.
    if isCancelled {
      try? FileManager.default.removeItem(at: o.output)
      throw CardVideoError.cancelled
    }
    switch session.status {
    case .completed:
      progress(1)
      return CardVideoResult(output: o.output, seconds: seconds)
    case .cancelled:
      try? FileManager.default.removeItem(at: o.output)
      throw CardVideoError.cancelled
    default:
      try? FileManager.default.removeItem(at: o.output)
      throw CardVideoError.exportFailed(session.error?.localizedDescription ?? "unknown")
    }
  }
}

/// R5 (RD-79, RD-82): small upright JPEG frames of the clip at `times`, for
/// the Trim timeline, written into `directory` (the app's cache) as
/// `<prefix>-<index>.jpg`. Nothing leaves the device; the caller deletes the
/// folder when the media changes or the composer closes. A time past the end
/// gives the last frame. Throws when the file has no video.
public func cardVideoThumbnails(_ url: URL, times: [Double], maxSide: Double, directory: URL,
                                prefix: String) async throws -> [URL] {
  let asset = AVURLAsset(url: url)
  guard try await asset.loadTracks(withMediaType: .video).first != nil else {
    throw CardVideoError.noVideoTrack
  }
  let total = CMTimeGetSeconds(try await asset.load(.duration))
  let generator = AVAssetImageGenerator(asset: asset)
  generator.appliesPreferredTrackTransform = true
  let side = CGFloat(max(16, min(maxSide.isFinite ? maxSide : 160, 512)))
  generator.maximumSize = CGSize(width: side, height: side)
  // Near the asked time is enough for a timeline, and much faster.
  let tolerance = CMTime(seconds: 0.25, preferredTimescale: 600)
  generator.requestedTimeToleranceBefore = tolerance
  generator.requestedTimeToleranceAfter = tolerance
  try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
  var out: [URL] = []
  for (i, t) in times.enumerated() {
    let at = min(max(0, t.isFinite ? t : 0), max(0, total - 0.05))
    let image = try await generator.image(at: CMTime(seconds: at, preferredTimescale: 600)).image
    let file = directory.appendingPathComponent("\(prefix)-\(i).jpg")
    try? FileManager.default.removeItem(at: file)
    guard let dest = CGImageDestinationCreateWithURL(file as CFURL, "public.jpeg" as CFString, 1, nil) else {
      throw CardVideoError.exportFailed("thumbnail")
    }
    CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: 0.7] as CFDictionary)
    if !CGImageDestinationFinalize(dest) { throw CardVideoError.exportFailed("thumbnail") }
    out.append(file)
  }
  return out
}
