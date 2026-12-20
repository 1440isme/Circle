import AVFoundation
import AVKit
import CoreMedia
import ExpoModulesCore
import UIKit

public final class ExpoNativePipModule: Module {
  private var pipController: AVPictureInPictureController?
  private var autoEnterEnabled = false
  private let pipDelegate = PipControllerDelegate()

  public func definition() -> ModuleDefinition {
    Name("ExpoNativePip")

    Function("isSupported") { () -> Bool in
      return AVPictureInPictureController.isPictureInPictureSupported()
    }

    Function("setAutoEnterEnabled") { (enabled: Bool, _ aspectWidth: Int?, _ aspectHeight: Int?) -> Bool in
      self.autoEnterEnabled = enabled
      DispatchQueue.main.async {
        if enabled {
          self.configureAudioSessionForPip()
          self.ensurePipController()
        } else {
          self.teardownPipController()
        }
      }
      return AVPictureInPictureController.isPictureInPictureSupported()
    }

    Function("enterPictureInPicture") { (_ aspectWidth: Int?, _ aspectHeight: Int?) -> Bool in
      guard AVPictureInPictureController.isPictureInPictureSupported() else { return false }
      DispatchQueue.main.async {
        self.configureAudioSessionForPip()
        self.ensurePipController()
        if let controller = self.pipController, !controller.isPictureInPictureActive {
          controller.startPictureInPicture()
        }
      }
      return true
    }

    Function("exitPictureInPicture") { () -> Bool in
      DispatchQueue.main.async {
        if let controller = self.pipController, controller.isPictureInPictureActive {
          controller.stopPictureInPicture()
        }
      }
      return true
    }
  }

  private func configureAudioSessionForPip() {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(
        .playAndRecord,
        mode: .videoChat,
        options: [.defaultToSpeaker, .allowBluetoothA2DP, .allowBluetoothHFP]
      )
      try session.setActive(true)
    } catch {
      // Non-fatal: audio session may already be managed by WebRTC
    }
  }

  private func ensurePipController() {
    guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
    if pipController != nil { return }

    let sampleLayer = AVSampleBufferDisplayLayer()
    sampleLayer.frame = CGRect(x: 0, y: 0, width: 1, height: 1)
    let contentSource = AVPictureInPictureController.ContentSource(
      sampleBufferDisplayLayer: sampleLayer,
      playbackDelegate: PipPlaybackDelegateStub.shared
    )
    let controller = AVPictureInPictureController(contentSource: contentSource)
    controller.delegate = pipDelegate
    controller.canStartPictureInPictureAutomaticallyFromInline = autoEnterEnabled
    pipController = controller
  }

  private func teardownPipController() {
    if let controller = pipController {
      if controller.isPictureInPictureActive {
        controller.stopPictureInPicture()
      }
      controller.delegate = nil
      pipController = nil
    }
  }
}

private final class PipControllerDelegate: NSObject, AVPictureInPictureControllerDelegate {
  func pictureInPictureControllerDidStopPictureInPicture(
    _ pictureInPictureController: AVPictureInPictureController
  ) {
    // Ready for next transition
  }
}

private final class PipPlaybackDelegateStub: NSObject, AVPictureInPictureSampleBufferPlaybackDelegate {
  static let shared = PipPlaybackDelegateStub()

  func pictureInPictureController(
    _ pictureInPictureController: AVPictureInPictureController,
    setPlaying playing: Bool
  ) {}

  func pictureInPictureControllerTimeRangeForPlayback(
    _ pictureInPictureController: AVPictureInPictureController
  ) -> CMTimeRange {
    return CMTimeRange(start: .negativeInfinity, duration: .positiveInfinity)
  }

  func pictureInPictureControllerIsPlaybackPaused(
    _ pictureInPictureController: AVPictureInPictureController
  ) -> Bool {
    return false
  }

  func pictureInPictureController(
    _ pictureInPictureController: AVPictureInPictureController,
    didTransitionToRenderSize newRenderSize: CMVideoDimensions
  ) {}

  func pictureInPictureController(
    _ pictureInPictureController: AVPictureInPictureController,
    skipByInterval skipInterval: CMTime,
    completion completionHandler: @escaping () -> Void
  ) {
    completionHandler()
  }
}
