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
  {
    marker: 'private var frontMirror: Boolean = false',
    find: `    private var currentBackLens: String = "wide"
    private var currentFlashMode: Int = ImageCapture.FLASH_MODE_OFF`,
    replace: `    private var currentBackLens: String = "wide"
    private var currentFlashMode: Int = ImageCapture.FLASH_MODE_OFF
    private var frontMirror: Boolean = false
    private var backMirror: Boolean = false
    private var frontZoom: Float = 0f
    private var backZoom: Float = 0f`,
  },
  {
    marker: 'fun setMirror(side: String, mirror: Boolean)',
    find: `    fun setZoom(side: String, normalizedZoom: Float) {
        val camera = if (side == "front") frontCamera else backCamera
        camera ?: return
        val zoomState = camera.cameraInfo.zoomState.value ?: return
        val minZoom = zoomState.minZoomRatio
        val maxZoom = zoomState.maxZoomRatio
        val ratio = minZoom + normalizedZoom * (maxZoom - minZoom)
        camera.cameraControl.setZoomRatio(ratio.coerceIn(minZoom, maxZoom))
    }`,
    replace: `    fun setZoom(side: String, normalizedZoom: Float) {
        if (side == "front") frontZoom = normalizedZoom else backZoom = normalizedZoom
        val camera = if (side == "front") frontCamera else backCamera
        camera ?: return
        val zoomState = camera.cameraInfo.zoomState.value ?: return
        val minZoom = zoomState.minZoomRatio
        val maxZoom = zoomState.maxZoomRatio
        val ratio = minZoom + normalizedZoom.coerceIn(0f, 1f) * (maxZoom - minZoom)
        camera.cameraControl.setZoomRatio(ratio.coerceIn(minZoom, maxZoom))
    }

    fun setMirror(side: String, mirror: Boolean) {
        if (side == "front") frontMirror = mirror else backMirror = mirror
    }`,
  },
  {
    marker: 'setZoom("front", frontZoom)',
    find: `            applyBackLensZoom()

            front.showPreview()`,
    replace: `            applyBackLensZoom()
            setZoom("front", frontZoom)
            if (backZoom > 0.02f) {
                setZoom("back", backZoom)
            }

            front.showPreview()`,
  },
  {
    marker: 'val frontMetadata = ImageCapture.Metadata()',
    find: `        frontCapture.takePicture(ImageCapture.OutputFileOptions.Builder(frontFile).build(), ContextCompat.getMainExecutor(context), frontCallback)
        backCapture.takePicture(ImageCapture.OutputFileOptions.Builder(backFile).build(), ContextCompat.getMainExecutor(context), backCallback)`,
    replace: `        val frontMetadata = ImageCapture.Metadata().apply {
            isReversedHorizontal = frontMirror
        }
        val backMetadata = ImageCapture.Metadata().apply {
            isReversedHorizontal = backMirror
        }
        frontCapture.takePicture(
            ImageCapture.OutputFileOptions.Builder(frontFile).setMetadata(frontMetadata).build(),
            ContextCompat.getMainExecutor(context),
            frontCallback
        )
        backCapture.takePicture(
            ImageCapture.OutputFileOptions.Builder(backFile).setMetadata(backMetadata).build(),
            ContextCompat.getMainExecutor(context),
            backCallback
        )`,
  },
  {
    marker: 'val exif = androidx.exifinterface.media.ExifInterface(file.absolutePath)',
    find: `                if (quality < 1.0) {
                    try {
                        val bitmap = BitmapFactory.decodeFile(file.absolutePath)
                        FileOutputStream(file).use { out ->
                            bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, (quality * 100).toInt(), out)
                        }
                        bitmap.recycle()
                    } catch (_: Exception) {}
                }`,
    replace: `                if (quality < 1.0) {
                    try {
                        val exif = androidx.exifinterface.media.ExifInterface(file.absolutePath)
                        val orientation = exif.getAttributeInt(
                            androidx.exifinterface.media.ExifInterface.TAG_ORIENTATION,
                            androidx.exifinterface.media.ExifInterface.ORIENTATION_NORMAL
                        )
                        val rawBitmap = BitmapFactory.decodeFile(file.absolutePath)
                        if (rawBitmap != null) {
                            val matrix = android.graphics.Matrix()
                            when (orientation) {
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f, -1f)
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_TRANSPOSE -> {
                                    matrix.setRotate(90f)
                                    matrix.postScale(-1f, 1f)
                                }
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_TRANSVERSE -> {
                                    matrix.setRotate(270f)
                                    matrix.postScale(-1f, 1f)
                                }
                                androidx.exifinterface.media.ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(270f)
                            }
                            val finalBitmap = if (!matrix.isIdentity) {
                                android.graphics.Bitmap.createBitmap(rawBitmap, 0, 0, rawBitmap.width, rawBitmap.height, matrix, true)
                                    .also { if (it !== rawBitmap) rawBitmap.recycle() }
                            } else {
                                rawBitmap
                            }
                            FileOutputStream(file).use { out ->
                                finalBitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, (quality * 100).toInt(), out)
                            }
                            finalBitmap.recycle()
                        }
                    } catch (_: Exception) {}
                }`,
  },
]);

patchFile('android/src/main/java/expo/modules/dualcamera/DualCameraView.kt', [
  {
    marker: 'private fun updatePreviewMirror()',
    find: `    private var side: String = "back"`,
    replace: `    private var side: String = "back"
    private var mirror: Boolean = false

    private fun updatePreviewMirror() {
        val defaultFrontMirror = side == "front"
        previewView.scaleX = if (mirror != defaultFrontMirror) -1f else 1f
    }`,
  },
  {
    marker: 'updatePreviewMirror()\n        if (wasAttached) DualCameraSessionManager.register',
    find: `    fun setSide(newSide: String) {
        if (newSide == side) return
        val wasAttached = isAttachedToWindow
        if (wasAttached) DualCameraSessionManager.unregister(this)
        side = newSide
        if (wasAttached) DualCameraSessionManager.register(this, side, context)
    }`,
    replace: `    fun setSide(newSide: String) {
        if (newSide == side) return
        val wasAttached = isAttachedToWindow
        if (wasAttached) DualCameraSessionManager.unregister(this)
        side = newSide
        DualCameraSessionManager.setMirror(side, mirror)
        updatePreviewMirror()
        if (wasAttached) DualCameraSessionManager.register(this, side, context)
    }`,
  },
  {
    marker: 'DualCameraSessionManager.setMirror(side, mirror)\n        updatePreviewMirror()',
    find: `    fun setMirror(mirror: Boolean) {
        previewView.scaleX = if (mirror) -1f else 1f
    }`,
    replace: `    fun setMirror(mirror: Boolean) {
        this.mirror = mirror
        DualCameraSessionManager.setMirror(side, mirror)
        updatePreviewMirror()
    }`,
  },
  {
    marker: 'updatePreviewMirror()\n        DualCameraSessionManager.register(this, side, context)',
    find: `    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        DualCameraSessionManager.register(this, side, context)
    }`,
    replace: `    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        DualCameraSessionManager.setMirror(side, mirror)
        updatePreviewMirror()
        DualCameraSessionManager.register(this, side, context)
    }`,
  },
]);

patchFile('ios/DualCameraView.swift', [
  {
    marker: 'private var pendingMirror: Bool = false',
    find: `    private var side: String = "back"
    private var errorLabel: UILabel?`,
    replace: `    private var side: String = "back"
    private var pendingMirror: Bool = false
    private var errorLabel: UILabel?`,
  },
  {
    marker: 'CATransaction.setDisableActions(true)',
    find: `    public override func layoutSubviews() {
        super.layoutSubviews()
        previewLayer?.frame = bounds
        errorLabel?.frame = bounds
    }`,
    replace: `    public override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        previewLayer?.frame = bounds
        errorLabel?.frame = bounds
        CATransaction.commit()
    }`,
  },
  {
    marker: 'DualCameraSessionManager.shared.setMirror(side: side, mirror: pendingMirror)',
    find: `    @objc private func handleWindowChange() {
        if window != nil {
            DualCameraSessionManager.shared.register(self, side: side)
        } else {
            DualCameraSessionManager.shared.unregister(self)
        }
    }`,
    replace: `    @objc private func handleWindowChange() {
        if window != nil {
            DualCameraSessionManager.shared.setMirror(side: side, mirror: pendingMirror)
            DualCameraSessionManager.shared.register(self, side: side)
        } else {
            DualCameraSessionManager.shared.unregister(self)
        }
    }`,
  },
  {
    marker: 'DualCameraSessionManager.shared.setMirror(side: side, mirror: mirror)',
    find: `    func setSide(_ newSide: String) {
        guard newSide != side else { return }
        let wasAttached = window != nil
        if wasAttached { DualCameraSessionManager.shared.unregister(self) }
        side = newSide
        if wasAttached { DualCameraSessionManager.shared.register(self, side: side) }
    }`,
    replace: `    func setSide(_ newSide: String) {
        guard newSide != side else { return }
        let wasAttached = window != nil
        if wasAttached { DualCameraSessionManager.shared.unregister(self) }
        side = newSide
        DualCameraSessionManager.shared.setMirror(side: side, mirror: pendingMirror)
        if wasAttached { DualCameraSessionManager.shared.register(self, side: side) }
    }`,
  },
  {
    marker: 'pendingMirror = mirror\n        DualCameraSessionManager.shared.setMirror(side: side, mirror: mirror)',
    find: `    func setMirror(_ mirror: Bool) {
        guard let connection = previewLayer?.connection else { return }
        if connection.isVideoMirroringSupported {
            connection.automaticallyAdjustsVideoMirroring = false
            connection.isVideoMirrored = mirror
        }
    }`,
    replace: `    func setMirror(_ mirror: Bool) {
        pendingMirror = mirror
        DualCameraSessionManager.shared.setMirror(side: side, mirror: mirror)
        guard let connection = previewLayer?.connection else { return }
        if connection.isVideoMirroringSupported {
            connection.automaticallyAdjustsVideoMirroring = false
            connection.isVideoMirrored = mirror
        }
    }`,
  },
  {
    marker: 'if let connection = layer.connection, connection.isVideoMirroringSupported',
    find: `    func attachPreview(_ layer: AVCaptureVideoPreviewLayer) {
        previewLayer?.removeFromSuperlayer()
        layer.frame = bounds
        layer.videoGravity = .resizeAspectFill
        self.layer.insertSublayer(layer, at: 0)
        previewLayer = layer
        errorLabel?.isHidden = true
    }`,
    replace: `    func attachPreview(_ layer: AVCaptureVideoPreviewLayer) {
        previewLayer?.removeFromSuperlayer()
        layer.frame = bounds
        layer.videoGravity = .resizeAspectFill
        self.layer.insertSublayer(layer, at: 0)
        if let connection = layer.connection, connection.isVideoMirroringSupported {
            connection.automaticallyAdjustsVideoMirroring = false
            connection.isVideoMirrored = pendingMirror
        }
        previewLayer = layer
        errorLabel?.isHidden = true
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
    marker: 'private var frontMirror: Bool = false',
    find: `    // Settings (set via view props, used during capture)
    private var flashMode: AVCaptureDevice.FlashMode = .off`,
    replace: `    // Settings (set via view props, used during capture)
    private var flashMode: AVCaptureDevice.FlashMode = .off
    private var frontMirror: Bool = false
    private var backMirror: Bool = false
    private var frontZoom: Double = 0.1386468838
    private var backZoom: Double = 0.3010299957`,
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
    marker: 'func setMirror(side: String, mirror: Bool)',
    find: `    func setZoom(side: String, normalizedZoom: Double) {
        let device = (side == "front") ? frontDevice : backDevice
        guard let dev = device else { return }

        let minZoom = dev.minAvailableVideoZoomFactor
        let maxZoom = dev.maxAvailableVideoZoomFactor
        let factor = minZoom + CGFloat(normalizedZoom) * (maxZoom - minZoom)

        do {
            try dev.lockForConfiguration()
            dev.videoZoomFactor = factor
            dev.unlockForConfiguration()
        } catch {}
    }`,
    replace: `    func setZoom(side: String, normalizedZoom: Double) {
        if side == "front" { frontZoom = normalizedZoom } else { backZoom = normalizedZoom }
        let device = (side == "front") ? frontDevice : backDevice
        guard let dev = device else { return }

        let minZoom = dev.minAvailableVideoZoomFactor
        let maxZoom = dev.maxAvailableVideoZoomFactor
        let clampedNorm = max(0.0, min(1.0, normalizedZoom))
        // Apple-native perceptual zoom scale (back 0.5x..5x via virtual switchOver, front 0.8x..4x)
        let targetFactor: CGFloat
        if side == "front" {
            let displayZoom = 0.8 * pow(5.0, Double(clampedNorm))
            targetFactor = CGFloat(displayZoom / 0.8) * minZoom
        } else {
            let wideFactor: CGFloat
            if dev.constituentDevices.contains(where: { $0.deviceType == .builtInUltraWideCamera }),
               let switchOver = dev.virtualDeviceSwitchOverVideoZoomFactors.first {
                wideFactor = CGFloat(truncating: switchOver)
            } else {
                wideFactor = 1.0
            }
            let displayZoom = 0.5 * pow(10.0, Double(clampedNorm))
            targetFactor = CGFloat(displayZoom) * wideFactor
        }
        let factor = max(minZoom, min(maxZoom, targetFactor))

        do {
            try dev.lockForConfiguration()
            let delta = abs(dev.videoZoomFactor - factor)
            if delta > 0.15 && !dev.isRampingVideoZoom {
                dev.ramp(toVideoZoomFactor: factor, withRate: 8.0)
            } else {
                dev.cancelVideoZoomRamp()
                dev.videoZoomFactor = factor
            }
            dev.unlockForConfiguration()
        } catch {}
    }

    func setMirror(side: String, mirror: Bool) {
        if side == "front" { frontMirror = mirror } else { backMirror = mirror }
    }`,
  },
  {
    marker: '// Patched: single-pass preview + photo wiring without unused video outputs',
    find: `        // Capture strong refs for the closure
        let capturedFrontView = frontView
        let capturedBackView = backView

        sessionQueue.async { [weak self] in
            guard let self else { return }

            session.beginConfiguration()

            // --- Inputs ---
            if session.canAddInput(frontInput) { session.addInputWithNoConnections(frontInput) }
            if session.canAddInput(backInput) { session.addInputWithNoConnections(backInput) }

            // --- Video data outputs ---
            let frontOutput = AVCaptureVideoDataOutput()
            let backOutput = AVCaptureVideoDataOutput()
            if session.canAddOutput(frontOutput) { session.addOutputWithNoConnections(frontOutput) }
            if session.canAddOutput(backOutput) { session.addOutputWithNoConnections(backOutput) }

            // --- Photo outputs ---
            let frontPhoto = AVCapturePhotoOutput()
            let backPhoto = AVCapturePhotoOutput()
            if session.canAddOutput(frontPhoto) { session.addOutputWithNoConnections(frontPhoto) }
            if session.canAddOutput(backPhoto) { session.addOutputWithNoConnections(backPhoto) }

            guard let frontPort = frontInput.ports.first,
                  let backPort = backInput.ports.first else {
                DispatchQueue.main.async {
                    capturedFrontView.showError("Could not get camera ports")
                    capturedBackView.showError("Could not get camera ports")
                }
                return
            }

            // --- Video connections ---
            let frontVideoConn = AVCaptureConnection(inputPorts: [frontPort], output: frontOutput)
            let backVideoConn = AVCaptureConnection(inputPorts: [backPort], output: backOutput)
            if session.canAddConnection(frontVideoConn) { session.addConnection(frontVideoConn) }
            if session.canAddConnection(backVideoConn) { session.addConnection(backVideoConn) }

            // --- Photo connections ---
            let frontPhotoConn = AVCaptureConnection(inputPorts: [frontPort], output: frontPhoto)
            let backPhotoConn = AVCaptureConnection(inputPorts: [backPort], output: backPhoto)
            if session.canAddConnection(frontPhotoConn) { session.addConnection(frontPhotoConn) }
            if session.canAddConnection(backPhotoConn) { session.addConnection(backPhotoConn) }

            // Store photo connections for later use
            self.frontPhotoConnection = frontPhotoConn
            self.backPhotoConnection = backPhotoConn

            session.commitConfiguration()

            // --- Preview layers (must be on main thread for UIKit) ---
            DispatchQueue.main.async {
                let frontPreview = AVCaptureVideoPreviewLayer()
                frontPreview.setSessionWithNoConnection(session)
                let backPreview = AVCaptureVideoPreviewLayer()
                backPreview.setSessionWithNoConnection(session)

                let frontPreviewConn = AVCaptureConnection(inputPort: frontPort, videoPreviewLayer: frontPreview)
                if session.canAddConnection(frontPreviewConn) { session.addConnection(frontPreviewConn) }
                let backPreviewConn = AVCaptureConnection(inputPort: backPort, videoPreviewLayer: backPreview)
                if session.canAddConnection(backPreviewConn) { session.addConnection(backPreviewConn) }

                capturedFrontView.attachPreview(frontPreview)
                capturedBackView.attachPreview(backPreview)

                self.session = session
                self.frontDevice = frontDev
                self.backDevice = backDev
                self.frontPhotoOutput = frontPhoto
                self.backPhotoOutput = backPhoto

                // Start the session AFTER preview connections are wired up
                self.sessionQueue.async {
                    session.startRunning()

                    DispatchQueue.main.async {
                        if session.isRunning {
                            self.isRunning = true
                            self.isPaused = false
                            capturedFrontView.sessionDidStart()
                            capturedBackView.sessionDidStart()
                        } else {
                            capturedFrontView.showError("Failed to start camera session")
                            capturedBackView.showError("Failed to start camera session")
                        }
                    }
                }
            }
        }`,
    replace: `        // Patched: single-pass preview + photo wiring without unused video outputs
        let capturedFrontView = frontView
        let capturedBackView = backView

        let frontPreview = AVCaptureVideoPreviewLayer()
        frontPreview.setSessionWithNoConnection(session)
        let backPreview = AVCaptureVideoPreviewLayer()
        backPreview.setSessionWithNoConnection(session)

        sessionQueue.async { [weak self] in
            guard let self else { return }

            session.beginConfiguration()

            // --- Inputs ---
            if session.canAddInput(frontInput) { session.addInputWithNoConnections(frontInput) }
            if session.canAddInput(backInput) { session.addInputWithNoConnections(backInput) }

            // --- Photo outputs ---
            let frontPhoto = AVCapturePhotoOutput()
            let backPhoto = AVCapturePhotoOutput()
            if session.canAddOutput(frontPhoto) { session.addOutputWithNoConnections(frontPhoto) }
            if session.canAddOutput(backPhoto) { session.addOutputWithNoConnections(backPhoto) }

            guard let frontPort = frontInput.ports.first,
                  let backPort = backInput.ports.first else {
                session.commitConfiguration()
                DispatchQueue.main.async {
                    capturedFrontView.showError("Could not get camera ports")
                    capturedBackView.showError("Could not get camera ports")
                }
                return
            }

            // --- Photo connections ---
            let frontPhotoConn = AVCaptureConnection(inputPorts: [frontPort], output: frontPhoto)
            let backPhotoConn = AVCaptureConnection(inputPorts: [backPort], output: backPhoto)
            if session.canAddConnection(frontPhotoConn) { session.addConnection(frontPhotoConn) }
            if session.canAddConnection(backPhotoConn) { session.addConnection(backPhotoConn) }

            // --- Preview connections (inside the same configuration transaction) ---
            let frontPreviewConn = AVCaptureConnection(inputPort: frontPort, videoPreviewLayer: frontPreview)
            if session.canAddConnection(frontPreviewConn) { session.addConnection(frontPreviewConn) }
            let backPreviewConn = AVCaptureConnection(inputPort: backPort, videoPreviewLayer: backPreview)
            if session.canAddConnection(backPreviewConn) { session.addConnection(backPreviewConn) }

            session.commitConfiguration()

            self.frontPhotoConnection = frontPhotoConn
            self.backPhotoConnection = backPhotoConn
            self.session = session
            self.frontDevice = frontDev
            self.backDevice = backDev
            self.frontPhotoOutput = frontPhoto
            self.backPhotoOutput = backPhoto

            self.setZoom(side: "front", normalizedZoom: self.frontZoom)
            self.setZoom(side: "back", normalizedZoom: self.backZoom)

            DispatchQueue.main.async {
                capturedFrontView.attachPreview(frontPreview)
                capturedBackView.attachPreview(backPreview)
            }

            session.startRunning()

            DispatchQueue.main.async {
                if session.isRunning {
                    self.isRunning = true
                    self.isPaused = false
                    capturedFrontView.sessionDidStart()
                    capturedBackView.sessionDidStart()
                } else {
                    capturedFrontView.showError("Failed to start camera session")
                    capturedBackView.showError("Failed to start camera session")
                }
            }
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
  {
    marker: 'backSettings.flashMode = requestedFlash',
    find: `        // Set video orientation for both photo connections
        if let frontConn = frontPhotoConnection, frontConn.isVideoOrientationSupported {
            frontConn.videoOrientation = .portrait
        }
        if let backConn = backPhotoConnection, backConn.isVideoOrientationSupported {
            backConn.videoOrientation = .portrait
        }

        sessionQueue.async {
            frontOutput.capturePhoto(with: AVCapturePhotoSettings(), delegate: frontDelegate)
            backOutput.capturePhoto(with: AVCapturePhotoSettings(), delegate: backDelegate)
        }`,
    replace: `        // Set video orientation and mirror parity for both photo connections
        if let frontConn = frontPhotoConnection {
            if frontConn.isVideoOrientationSupported {
                frontConn.videoOrientation = .portrait
            }
            if frontConn.isVideoMirroringSupported {
                frontConn.automaticallyAdjustsVideoMirroring = false
                frontConn.isVideoMirrored = frontMirror
            }
        }
        if let backConn = backPhotoConnection {
            if backConn.isVideoOrientationSupported {
                backConn.videoOrientation = .portrait
            }
            if backConn.isVideoMirroringSupported {
                backConn.automaticallyAdjustsVideoMirroring = false
                backConn.isVideoMirrored = backMirror
            }
        }

        let requestedFlash = self.flashMode
        let canUseBackFlash = requestedFlash == .off ||
            (self.backDevice?.isFlashAvailable == true && backOutput.supportedFlashModes.contains(requestedFlash))

        sessionQueue.async {
            let frontSettings = AVCapturePhotoSettings()
            let backSettings = AVCapturePhotoSettings()
            if canUseBackFlash {
                backSettings.flashMode = requestedFlash
            }
            frontOutput.capturePhoto(with: frontSettings, delegate: frontDelegate)
            backOutput.capturePhoto(with: backSettings, delegate: backDelegate)
        }`,
  },
  {
    marker: '// Patched: widest uncropped front camera + virtual multi-lens back camera',
    find: `        guard let frontDev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front),
              let frontInput = try? AVCaptureDeviceInput(device: frontDev) else {
            frontView.showError("Front camera unavailable")
            return
        }

        let preferredType = backDeviceType()
        guard let backDev = AVCaptureDevice.default(preferredType, for: .video, position: .back)
                ?? AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let backInput = try? AVCaptureDeviceInput(device: backDev) else {
            backView.showError("Back camera unavailable")
            return
        }`,
    replace: `        // Patched: widest uncropped front camera + virtual multi-lens back camera
        let frontDiscovery = AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInUltraWideCamera, .builtInTrueDepthCamera, .builtInWideAngleCamera],
            mediaType: .video,
            position: .front
        )
        guard let frontDev = frontDiscovery.devices.first
                ?? AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front),
              let frontInput = try? AVCaptureDeviceInput(device: frontDev) else {
            frontView.showError("Front camera unavailable")
            return
        }

        // Select the widest uncropped 4:3 activeFormat (within MultiCam bandwidth, <= 1920px wide)
        // so users get the full selfie field of view without exceeding hardwareCost on MultiCam.
        let front43Formats = frontDev.formats.filter {
            guard $0.isMultiCamSupported && $0.videoFieldOfView > 0 else { return false }
            let dim = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
            return dim.width <= 1920 && dim.height > 0 && abs(Double(dim.width) / Double(dim.height) - (4.0 / 3.0)) < 0.05
        }
        let frontPool = front43Formats.isEmpty
            ? frontDev.formats.filter({
                guard $0.isMultiCamSupported && $0.videoFieldOfView > 0 else { return false }
                let dim = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
                return dim.width <= 1920
            })
            : front43Formats
        if let widestFormat = frontPool.max(by: { a, b in
            if abs(a.videoFieldOfView - b.videoFieldOfView) > 0.5 {
                return a.videoFieldOfView < b.videoFieldOfView
            }
            let dimA = CMVideoFormatDescriptionGetDimensions(a.formatDescription)
            let dimB = CMVideoFormatDescriptionGetDimensions(b.formatDescription)
            return (dimA.width * dimA.height) < (dimB.width * dimB.height)
        }) {
            do {
                try frontDev.lockForConfiguration()
                frontDev.activeFormat = widestFormat
                frontDev.videoZoomFactor = frontDev.minAvailableVideoZoomFactor
                frontDev.unlockForConfiguration()
            } catch {}
        }

        // Note: AVCaptureMultiCamSession only supports physical cameras (not virtual triple/dualWide cameras).
        let preferredType = backDeviceType()
        guard let backDev = AVCaptureDevice.default(preferredType, for: .video, position: .back)
                ?? AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let backInput = try? AVCaptureDeviceInput(device: backDev) else {
            backView.showError("Back camera unavailable")
            return
        }`,
  },
]);
