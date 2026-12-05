import AVFoundation
import CoreImage
import ImageIO

// Pitch 28 R1 (spec §21.3, RD-29, RD-33). This file has no Expo or UIKit
// imports, so the macOS harness in ../test compiles and tests this exact
// file (`test/run.sh`).

/// Composes a progress-card video: the source video's first `maxSeconds`,
/// scaled to cover the card (centered crop, never stretched), with the
/// transparent card overlay on top of every frame. Silent, SDR (Rec. 709),
/// H.264 MP4. Everything happens on the device: nothing is uploaded.
public enum CardVideoError: Error, Equatable {
  case noVideoTrack
  case unreadableOverlay
  case tooShort
  case exportFailed(String)
  case cancelled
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
  public init(source: URL, overlay: URL, output: URL) {
    self.source = source; self.overlay = overlay; self.output = output
  }
}

public struct CardVideoResult {
  public var output: URL
  public var seconds: Double
}

/// The scale and offset that make a `w`×`h` frame cover `W`×`H`, centered.
public func coverTransform(width w: CGFloat, height h: CGFloat, toWidth W: CGFloat, toHeight H: CGFloat) -> CGAffineTransform {
  let s = max(W / w, H / h)
  return CGAffineTransform(scaleX: s, y: s)
    .concatenating(CGAffineTransform(translationX: (W - w * s) / 2, y: (H - h * s) / 2))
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
    let seconds = min(CMTimeGetSeconds(duration), o.maxSeconds)
    if !(seconds >= o.minSeconds) { throw CardVideoError.tooShort }
    let range = CMTimeRange(start: .zero, duration: CMTime(seconds: seconds, preferredTimescale: 600))

    // Video only: card videos are silent (no audio track is copied).
    let composition = AVMutableComposition()
    guard let videoTrack = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
      throw CardVideoError.exportFailed("track")
    }
    try videoTrack.insertTimeRange(range, of: track, at: .zero)
    videoTrack.preferredTransform = try await track.load(.preferredTransform)

    let black = CIImage(color: CIColor(red: 0, green: 0, blue: 0)).cropped(to: frame)
    let video = try await AVMutableVideoComposition.videoComposition(with: composition, applyingCIFiltersWithHandler: { request in
      // The source frame arrives with the track's orientation applied.
      let image = request.sourceImage
      let e = image.extent
      let placed = image
        .transformed(by: CGAffineTransform(translationX: -e.minX, y: -e.minY))
        .transformed(by: coverTransform(width: e.width, height: e.height, toWidth: W, toHeight: H))
      let out = overlay.composited(over: placed.composited(over: black)).cropped(to: frame)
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
