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
]);

patchFile('ios/Current/CameraSessionManager.swift', [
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
]);
