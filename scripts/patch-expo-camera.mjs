import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const pkgRoot = path.join(repoRoot, 'node_modules', 'expo-camera');

if (!fs.existsSync(pkgRoot)) {
  console.log('[patch-expo-camera] expo-camera not installed, skipping.');
  process.exit(0);
}

// Patch anchors were verified against expo-camera 58.0.14.
function patchFile(relativePath, replacements) {
  const filePath = path.join(pkgRoot, relativePath);
  if (!fs.existsSync(filePath)) {
    throw new Error(`[patch-expo-camera] Missing file: ${relativePath}`);
  }
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  for (const { marker, find, replace } of replacements) {
    if (content.includes(marker)) continue;
    if (!content.includes(find)) {
      throw new Error(`[patch-expo-camera] Could not match target in ${relativePath} for marker: ${marker}`);
    }
    content = content.replace(find, replace);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[patch-expo-camera] Patched ${relativePath}`);
  }
}

patchFile('android/src/main/java/expo/modules/camera/ExpoCameraView.kt', [
  {
    marker: 'private var boundBothPhotoAndVideo = false',
    find: `  private var shouldCreateCamera = false
  private var previewPaused = false`,
    replace: `  private var shouldCreateCamera = false
  private var previewPaused = false
  private var boundBothPhotoAndVideo = false`,
  },
  {
    marker: 'if (!boundBothPhotoAndVideo) {\n        shouldCreateCamera = true',
    find: `  var cameraMode: CameraMode = CameraMode.PICTURE
    set(value) {
      field = value
      shouldCreateCamera = true
    }`,
    replace: `  var cameraMode: CameraMode = CameraMode.PICTURE
    set(value) {
      field = value
      if (!boundBothPhotoAndVideo) {
        shouldCreateCamera = true
      }
    }`,
  },
  {
    marker: 'if (!shouldScanBarcodes && imageCaptureUseCase != null)',
    find: `    val useCases = UseCaseGroup.Builder().apply {
      addUseCase(preview)
      if (cameraMode == CameraMode.PICTURE) {
        imageCaptureUseCase?.let {
          addUseCase(it)
        }
        imageAnalysisUseCase?.let {
          addUseCase(it)
        }
      } else {
        addUseCase(videoCapture)
      }
    }.build()

    cameraProvider.unbindAll()
    camera = cameraProvider.bindToLifecycle(currentActivity, cameraSelector, useCases)`,
    replace: `    cameraProvider.unbindAll()
    if (!shouldScanBarcodes && imageCaptureUseCase != null) {
      val combinedUseCases = UseCaseGroup.Builder().apply {
        addUseCase(preview)
        imageCaptureUseCase?.let { addUseCase(it) }
        addUseCase(videoCapture)
      }.build()
      try {
        camera = cameraProvider.bindToLifecycle(currentActivity, cameraSelector, combinedUseCases)
        boundBothPhotoAndVideo = true
      } catch (_: Exception) {
        boundBothPhotoAndVideo = false
        val fallbackUseCases = UseCaseGroup.Builder().apply {
          addUseCase(preview)
          if (cameraMode == CameraMode.PICTURE) {
            imageCaptureUseCase?.let { addUseCase(it) }
          } else {
            addUseCase(videoCapture)
          }
        }.build()
        camera = cameraProvider.bindToLifecycle(currentActivity, cameraSelector, fallbackUseCases)
      }
    } else {
      boundBothPhotoAndVideo = false
      val useCases = UseCaseGroup.Builder().apply {
        addUseCase(preview)
        if (cameraMode == CameraMode.PICTURE) {
          imageCaptureUseCase?.let { addUseCase(it) }
          imageAnalysisUseCase?.let { addUseCase(it) }
        } else {
          addUseCase(videoCapture)
        }
      }.build()
      camera = cameraProvider.bindToLifecycle(currentActivity, cameraSelector, useCases)
    }`,
  },
  {
    marker: 'setCameraZoom(zoom)\n        }\n\n        else -> {}',
    find: `        CameraState.Type.OPEN -> {
          onCameraReady(Unit)
          setTorchEnabled(enableTorch)
        }`,
    replace: `        CameraState.Type.OPEN -> {
          onCameraReady(Unit)
          setTorchEnabled(enableTorch)
          setCameraZoom(zoom)
        }`,
  },
  {
    marker: '// Patched: linear [minZoomRatio, maxZoomRatio] mapping to match DualCamera zoom parity',
    find: `  private fun setCameraZoom(value: Float) {
    val maxZoomRatio = camera?.cameraInfo?.zoomState?.value?.maxZoomRatio ?: 1f
    val targetZoomRatio = max(1f, min(maxZoomRatio, value.coerceIn(0f, 1f) * maxZoomRatio))
    camera?.cameraControl?.setZoomRatio(targetZoomRatio)
  }`,
    replace: `  private fun setCameraZoom(value: Float) {
    // Patched: linear [minZoomRatio, maxZoomRatio] mapping to match DualCamera zoom parity
    val zoomState = camera?.cameraInfo?.zoomState?.value ?: return
    val minZoomRatio = zoomState.minZoomRatio
    val maxZoomRatio = zoomState.maxZoomRatio
    val targetZoomRatio = minZoomRatio + value.coerceIn(0f, 1f) * (maxZoomRatio - minZoomRatio)
    camera?.cameraControl?.setZoomRatio(max(minZoomRatio, min(maxZoomRatio, targetZoomRatio)))
  }`,
  },
]);

patchFile('ios/Current/CameraSessionManager.swift', [
  {
    marker: '// Patched: 4:3 widest-FOV video format so 1x video matches 1x photo framing',
    find: `    if delegate.mode == .video {
      if self.videoFileOutput == nil {
        self.setupMovieFileCapture(withSessionConfiguration: false)
      }
      self.updateSessionAudioIsMuted(withSessionConfiguration: false)
      self.updateSessionPreset(preset: delegate.videoQuality.toPreset(), withSessionConfiguration: false)
    }`,
    replace: `    if delegate.mode == .video {
      if self.videoFileOutput == nil {
        self.setupMovieFileCapture(withSessionConfiguration: false)
      }
      self.updateSessionAudioIsMuted(withSessionConfiguration: false)
      // Patched: 4:3 widest-FOV video format for single-sensor cameras (front); virtual multi-cam uses standard preset for reliable movie recording
      if let device = self.captureDeviceInput?.device, device.constituentDevices.count <= 1 {
        let video43Formats = device.formats.filter {
          let dim = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
          let supports30Fps = $0.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 30 }
          return supports30Fps && dim.width >= 1280 && dim.width <= 1920 && dim.height > 0 &&
            abs(Double(dim.width) / Double(dim.height) - (4.0 / 3.0)) < 0.05
        }
        if let widest43 = video43Formats.max(by: { a, b in
          if abs(a.videoFieldOfView - b.videoFieldOfView) > 0.5 {
            return a.videoFieldOfView < b.videoFieldOfView
          }
          let dimA = CMVideoFormatDescriptionGetDimensions(a.formatDescription)
          let dimB = CMVideoFormatDescriptionGetDimensions(b.formatDescription)
          return (dimA.width * dimA.height) < (dimB.width * dimB.height)
        }) {
          self.session.sessionPreset = .inputPriority
          do {
            try device.lockForConfiguration()
            device.activeFormat = widest43
            device.unlockForConfiguration()
          } catch {}
        } else {
          self.updateSessionPreset(preset: delegate.videoQuality.toPreset(), withSessionConfiguration: false)
        }
      } else {
        self.updateSessionPreset(preset: delegate.videoQuality.toPreset(), withSessionConfiguration: false)
      }
    }`,
  },
  {
    marker: 'self.session.commitConfiguration()\n      self.updateZoom()',
    find: `    self.session.beginConfiguration()
    defer { self.session.commitConfiguration() }`,
    replace: `    self.session.beginConfiguration()
    defer {
      self.session.commitConfiguration()
      self.updateZoom()
    }`,
  },
  {
    marker: '// Patched: virtual multi-lens back camera with full 0.5x ultra-wide zoom range',
    find: `    if let selectedDevice {
      addDevice(selectedDevice)
    } else {
      let device = delegate.presetCamera == .back
      ? deviceDiscovery.defaultBackCamera
      : deviceDiscovery.defaultFrontCamera

      if let device {
        addDevice(device, minZoomFactor: wideLensZoomFactor(device))
      }
    }`,
    replace: `    // Patched: virtual multi-lens back camera with full 0.5x ultra-wide zoom range
    if let selectedDevice {
      addDevice(selectedDevice, minZoomFactor: selectedDevice.minAvailableVideoZoomFactor)
    } else {
      let virtualBack = delegate.presetCamera == .back
      ? (lenses.first(where: { $0.deviceType == .builtInTripleCamera })
        ?? lenses.first(where: { $0.deviceType == .builtInDualWideCamera }))
      : nil
      let device = virtualBack ?? (delegate.presetCamera == .back
        ? deviceDiscovery.defaultBackCamera
        : deviceDiscovery.defaultFrontCamera)

      if let device {
        addDevice(device, minZoomFactor: device.minAvailableVideoZoomFactor)
      }
    }`,
  },
  {
    marker: '// Patched: Apple-native perceptual zoom scale (back 0.5x..5x, front 0.8x..4x) with smooth ramp',
    find: `      device.videoZoomFactor = minZoomFactor * pow(device.activeFormat.videoMaxZoomFactor / minZoomFactor, delegate.zoom)`,
    replace: `      // Patched: Apple-native perceptual zoom scale (back 0.5x..5x, front 0.8x..4x) with smooth ramp
      let minAvailable = device.minAvailableVideoZoomFactor
      let maxAvailable = device.maxAvailableVideoZoomFactor
      let clampedNorm = max(0.0, min(1.0, delegate.zoom))
      let targetFactor: CGFloat
      if device.position == .front {
        let displayZoom = 0.8 * pow(5.0, Double(clampedNorm))
        targetFactor = CGFloat(displayZoom / 0.8) * minAvailable
      } else {
        let wideFactor = wideLensZoomFactor(device)
        let displayZoom = 0.5 * pow(10.0, Double(clampedNorm))
        targetFactor = CGFloat(displayZoom) * wideFactor
      }
      let factor = max(minAvailable, min(maxAvailable, targetFactor))
      let delta = abs(device.videoZoomFactor - factor)
      if delta > 0.15 && !device.isRampingVideoZoom {
        device.ramp(toVideoZoomFactor: factor, withRate: 8.0)
      } else {
        device.cancelVideoZoomRamp()
        device.videoZoomFactor = factor
      }`,
  },
]);
