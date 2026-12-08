import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const pkgRoot = path.join(repoRoot, 'node_modules', 'expo-dual-camera');

if (!fs.existsSync(pkgRoot)) {
  console.log('[patch-expo-dual-camera] expo-dual-camera not installed, skipping.');
  process.exit(0);
}

// Patch anchors were verified against expo-dual-camera 55.2.13.
function patchFile(relativePath, replacements) {
  const filePath = path.join(pkgRoot, relativePath);
  if (!fs.existsSync(filePath)) {
    throw new Error(`[patch-expo-dual-camera] Missing file: ${relativePath}`);
  }
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  for (const { marker, find, replace } of replacements) {
    if (content.includes(marker)) continue;
    if (!content.includes(find)) {
      throw new Error(`[patch-expo-dual-camera] Could not match target in ${relativePath} for marker: ${marker}`);
    }
    content = content.replace(find, replace);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[patch-expo-dual-camera] Patched ${relativePath}`);
  }
}

patchFile('android/src/main/java/expo/modules/dualcamera/DualCameraSessionManager.kt', [
  {
    marker: 'import androidx.camera.core.ConcurrentCamera',
    find: 'import android.content.Context',
    replace: `import android.content.Context
import android.content.ContextWrapper
import androidx.camera.core.ConcurrentCamera
import androidx.camera.core.UseCaseGroup`,
  },
  {
    marker: '// Patched: avoid restarting session on Android lens prop change',
    find: `    fun setBackLens(lens: String, context: Context) {
        if (lens == currentBackLens) return
        currentBackLens = lens
        if (isRunning) {
            stop()
            startIfReady(context)
        }
    }`,
    replace: `    fun setBackLens(lens: String, context: Context) {
        if (lens == currentBackLens) return
        currentBackLens = lens
        // Patched: avoid restarting session on Android lens prop change
        if (isRunning) {
            applyBackLensZoom()
        }
    }`,
  },
  {
    marker: 'private fun resolveLifecycleOwner(context: Context): LifecycleOwner?',
    find: `    private fun startIfReady(context: Context) {
        if (isRunning) return
        val front = frontView?.get() ?: return
        val back = backView?.get() ?: return
        val provider = cameraProvider ?: return
        val lifecycleOwner = context as? LifecycleOwner ?: return

        try {
            provider.unbindAll()

            val backPreviewUseCase = Preview.Builder().build()
                .also { it.surfaceProvider = back.getPreviewView().surfaceProvider }
            val frontPreviewUseCase = Preview.Builder().build()
                .also { it.surfaceProvider = front.getPreviewView().surfaceProvider }

            val backCapture = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()
            val frontCapture = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()

            val backSelector = CameraSelector.Builder()
                .requireLensFacing(CameraSelector.LENS_FACING_BACK).build()
            val frontSelector = CameraSelector.Builder()
                .requireLensFacing(CameraSelector.LENS_FACING_FRONT).build()

            backCamera = provider.bindToLifecycle(
                lifecycleOwner, backSelector, backPreviewUseCase, backCapture
            )
            frontCamera = provider.bindToLifecycle(
                lifecycleOwner, frontSelector, frontPreviewUseCase, frontCapture
            )`,
    replace: `    private fun resolveLifecycleOwner(context: Context): LifecycleOwner? {
        var current: Context? = context
        while (current is ContextWrapper) {
            if (current is LifecycleOwner) return current
            val base = current.baseContext
            if (base === current) break
            current = base
        }
        return current as? LifecycleOwner
    }

    private fun startIfReady(context: Context) {
        if (isRunning) return
        val front = frontView?.get() ?: return
        val back = backView?.get() ?: return
        val provider = cameraProvider ?: return
        val lifecycleOwner = resolveLifecycleOwner(context) ?: run {
            front.showError("LifecycleOwner unavailable for dual camera")
            back.showError("LifecycleOwner unavailable for dual camera")
            return
        }

        try {
            provider.unbindAll()

            val backPreviewUseCase = Preview.Builder().build()
                .also { it.surfaceProvider = back.getPreviewView().surfaceProvider }
            val frontPreviewUseCase = Preview.Builder().build()
                .also { it.surfaceProvider = front.getPreviewView().surfaceProvider }

            val backCapture = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()
            val frontCapture = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()

            val concurrentPair = provider.availableConcurrentCameraInfos.firstOrNull { infos ->
                infos.any { it.lensFacing == CameraSelector.LENS_FACING_BACK } &&
                    infos.any { it.lensFacing == CameraSelector.LENS_FACING_FRONT }
            }

            if (concurrentPair != null) {
                val backSelector = CameraSelector.Builder()
                    .requireLensFacing(CameraSelector.LENS_FACING_BACK)
                    .build()
                val frontSelector = CameraSelector.Builder()
                    .requireLensFacing(CameraSelector.LENS_FACING_FRONT)
                    .build()

                val backGroup = UseCaseGroup.Builder()
                    .addUseCase(backPreviewUseCase)
                    .addUseCase(backCapture)
                    .build()
                val frontGroup = UseCaseGroup.Builder()
                    .addUseCase(frontPreviewUseCase)
                    .addUseCase(frontCapture)
                    .build()

                val backConfig = ConcurrentCamera.SingleCameraConfig(
                    backSelector,
                    lifecycleOwner,
                    backGroup
                )
                val frontConfig = ConcurrentCamera.SingleCameraConfig(
                    frontSelector,
                    lifecycleOwner,
                    frontGroup
                )

                val concurrentCamera = provider.bindToLifecycle(listOf(backConfig, frontConfig))
                backCamera = concurrentCamera.cameras.firstOrNull {
                    it.cameraInfo.lensFacing == CameraSelector.LENS_FACING_BACK
                }
                frontCamera = concurrentCamera.cameras.firstOrNull {
                    it.cameraInfo.lensFacing == CameraSelector.LENS_FACING_FRONT
                }
            } else {
                val backSelector = CameraSelector.Builder()
                    .requireLensFacing(CameraSelector.LENS_FACING_BACK).build()
                val frontSelector = CameraSelector.Builder()
                    .requireLensFacing(CameraSelector.LENS_FACING_FRONT).build()

                backCamera = provider.bindToLifecycle(
                    lifecycleOwner, backSelector, backPreviewUseCase, backCapture
                )
                frontCamera = provider.bindToLifecycle(
                    lifecycleOwner, frontSelector, frontPreviewUseCase, frontCapture
                )
            }`,
  },
]);

patchFile('ios/DualCameraSessionManager.swift', [
  {
    marker: 'private var pendingStartAfterStop = false',
    find: '    private var isStopping = false',
    replace: `    private var isStopping = false
    private var pendingStartAfterStop = false`,
  },
  {
    marker: 'if isStopping {\n            pendingStartAfterStop = true',
    find: `        // Don't restart while we're stopping the session
        if isStopping { return }`,
    replace: `        // Don't restart while we're stopping the session
        if isStopping {
            pendingStartAfterStop = true
            return
        }`,
  },
  {
    marker: 'let shouldRestart = self.pendingStartAfterStop',
    find: `    private func stop() {
        guard !isStopping else { return }
        isStopping = true
        isRunning = false
        isPaused = false
        activePhotoDelegates.removeAll()

        sessionQueue.async { [weak self] in
            self?.session?.stopRunning()

            DispatchQueue.main.async {
                self?.isStopping = false
                self?.frontView?.detachPreview()
                self?.backView?.detachPreview()
                self?.session = nil
                self?.frontDevice = nil
                self?.backDevice = nil
                self?.frontPhotoOutput = nil
                self?.backPhotoOutput = nil
                self?.frontPhotoConnection = nil
                self?.backPhotoConnection = nil
            }
        }
    }`,
    replace: `    private func stop() {
        guard !isStopping else { return }
        isStopping = true
        isRunning = false
        isPaused = false
        activePhotoDelegates.removeAll()

        let stoppingSession = session
        let stoppingFrontView = frontView
        let stoppingBackView = backView

        sessionQueue.async { [weak self] in
            stoppingSession?.stopRunning()

            DispatchQueue.main.async {
                guard let self else { return }
                self.isStopping = false
                if self.frontView == nil || self.frontView === stoppingFrontView {
                    stoppingFrontView?.detachPreview()
                }
                if self.backView == nil || self.backView === stoppingBackView {
                    stoppingBackView?.detachPreview()
                }
                self.session = nil
                self.frontDevice = nil
                self.backDevice = nil
                self.frontPhotoOutput = nil
                self.backPhotoOutput = nil
                self.frontPhotoConnection = nil
                self.backPhotoConnection = nil

                let shouldRestart = self.pendingStartAfterStop
                self.pendingStartAfterStop = false
                if shouldRestart {
                    self.startIfReady()
                }
            }
        }
    }`,
  },
]);
