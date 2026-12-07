import ExpoModulesCore
import UIKit

// Pitch 28 R1 (spec §21.3, RD-33): the JavaScript face of CardVideoComposer.
// File URLs in, a file URL out: nothing is uploaded, and the caller deletes
// the output once it is shared (RD-36).

struct CardFramingRecord: Record {
  @Field var mode: String = "fill"
  @Field var zoom: Double = 1
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var flip: Bool = false
}

struct CardVideoExportOptions: Record {
  @Field var sourceUri: String = ""
  @Field var overlayUri: String = ""
  @Field var outputUri: String = ""
  @Field var maxSeconds: Double = 30
  @Field var minSeconds: Double = 1
  /// R3: absent from an older JavaScript bundle, which means Fill, centered.
  @Field var framing: CardFramingRecord? = nil
  /// R5 (RD-79): where the card video starts in the source; absent = 0.
  @Field var startSeconds: Double = 0
}

private func fileURL(_ uri: String) -> URL? {
  guard let url = URL(string: uri), url.isFileURL else { return nil }
  return url
}

/// R5 (RD-82, review): the Trim frames go only into the app's own cache.
private func cacheFolder(_ uri: String) -> URL? {
  guard let url = fileURL(uri),
        let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else {
    return nil
  }
  let folder = url.standardizedFileURL.resolvingSymlinksInPath().path
  let root = caches.standardizedFileURL.resolvingSymlinksInPath().path
  return folder.hasPrefix(root + "/") ? url : nil
}

private func cardVideoException(_ code: String, _ reason: String) -> Exception {
  Exception(name: "CardVideoException", description: reason, code: code)
}

public class OverloadCardVideoModule: Module {
  // Set on the module's queue, cleared from the export task, and read by
  // `cancel` on the JavaScript thread: only under the lock.
  private let lock = NSLock()
  private var composer: CardVideoComposer?

  /// Makes `next` the running composer and returns the one it replaces.
  private func swapComposer(_ next: CardVideoComposer?) -> CardVideoComposer? {
    lock.lock()
    defer { lock.unlock() }
    let previous = composer
    composer = next
    return previous
  }

  private func clearComposer(ifRunning finished: CardVideoComposer) {
    lock.lock()
    defer { lock.unlock() }
    if composer === finished { composer = nil }
  }

  public func definition() -> ModuleDefinition {
    Name("OverloadCardVideo")

    Events("onProgress")

    AsyncFunction("exportVideo") { (options: CardVideoExportOptions, promise: Promise) in
      // Local files only: a remote URL is refused, never fetched.
      guard let source = fileURL(options.sourceUri),
            let overlay = fileURL(options.overlayUri),
            let output = fileURL(options.outputUri) else {
        promise.reject(cardVideoException("ERR_CARD_VIDEO_EXPORT", "Card videos are made from files on this iPhone."))
        return
      }
      let composer = CardVideoComposer()
      self.swapComposer(composer)?.cancel()
      var o = CardVideoOptions(source: source, overlay: overlay, output: output)
      o.maxSeconds = options.maxSeconds
      o.minSeconds = options.minSeconds
      o.startSeconds = options.startSeconds
      if let f = options.framing {
        o.framing = CardFraming(mode: f.mode, zoom: f.zoom, x: f.x, y: f.y, flip: f.flip)
      }
      Task {
        do {
          // The module lives as long as the app; a strong `self` is fine.
          let result = try await composer.export(o) { progress in
            self.sendEvent("onProgress", ["progress": Double(progress)])
          }
          promise.resolve(["uri": result.output.absoluteString, "seconds": result.seconds])
        } catch let error as CardVideoError {
          switch error {
          case .cancelled:
            promise.reject(cardVideoException("ERR_CARD_VIDEO_CANCELLED", "The video was cancelled."))
          case .tooShort:
            promise.reject(cardVideoException("ERR_CARD_VIDEO_TOO_SHORT", "The video is too short."))
          case .noVideoTrack:
            promise.reject(cardVideoException("ERR_CARD_VIDEO_NO_VIDEO", "The file has no video."))
          case .unreadableOverlay:
            promise.reject(cardVideoException("ERR_CARD_VIDEO_OVERLAY", "The card could not be read."))
          case .exportFailed(let detail):
            promise.reject(cardVideoException("ERR_CARD_VIDEO_EXPORT", "The video could not be made (\(detail))."))
          }
        } catch {
          promise.reject(cardVideoException("ERR_CARD_VIDEO_EXPORT", "The video could not be made."))
        }
        self.clearComposer(ifRunning: composer)
      }
    }

    // R3 (RD-61): the clip's size as it plays and its length, so the preview
    // frames it with the very numbers `exportVideo` will.
    AsyncFunction("videoInfo") { (uri: String, promise: Promise) in
      guard let url = fileURL(uri) else {
        promise.reject(cardVideoException("ERR_CARD_VIDEO_NO_VIDEO", "Card videos are made from files on this iPhone."))
        return
      }
      Task {
        do {
          let info = try await cardVideoInfo(url)
          promise.resolve(["width": info.width, "height": info.height, "seconds": info.seconds])
        } catch {
          promise.reject(cardVideoException("ERR_CARD_VIDEO_NO_VIDEO", "The file has no video."))
        }
      }
    }

    // R5 (RD-79): this build exports from a start time. An older one has no
    // such function and would silently ignore `startSeconds`, so the app
    // offers Trim only where this answers true.
    Function("supportsClipRange") { () -> Bool in
      true
    }

    // R5 (RD-79, RD-82): the Trim timeline's frames, as JPEGs in a cache
    // folder the app names. Local files only.
    AsyncFunction("videoThumbnails") { (uri: String, times: [Double], maxSide: Double, directoryUri: String, prefix: String, promise: Promise) in
      guard let url = fileURL(uri), let directory = cacheFolder(directoryUri),
            !prefix.isEmpty, prefix.allSatisfy({ $0.isLetter || $0.isNumber || $0 == "-" }),
            times.count <= 32 else {
        promise.reject(cardVideoException("ERR_CARD_VIDEO_NO_VIDEO", "Card videos are made from files on this iPhone."))
        return
      }
      Task {
        do {
          let files = try await cardVideoThumbnails(url, times: times, maxSide: maxSide,
                                                    directory: directory, prefix: prefix)
          promise.resolve(files.map { $0.absoluteString })
        } catch {
          promise.reject(cardVideoException("ERR_CARD_VIDEO_NO_VIDEO", "The video's frames could not be read."))
        }
      }
    }

    Function("cancel") {
      self.lock.lock()
      let running = self.composer
      self.lock.unlock()
      running?.cancel()
    }

    // Whether this device has a camera the system picker can open. The
    // picker raises (and the app ends) when asked for a camera that isn't
    // there, as on a simulator or a restricted device, so the app asks first.
    AsyncFunction("cameraAvailable") { () -> Bool in
      UIImagePickerController.isSourceTypeAvailable(.camera)
    }.runOnQueue(.main)
  }
}
