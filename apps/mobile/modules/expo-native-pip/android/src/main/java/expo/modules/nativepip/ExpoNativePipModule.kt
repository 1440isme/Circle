package expo.modules.nativepip

import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Build
import android.util.Rational
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoNativePipModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoNativePip")

    Function("isSupported") {
      val activity = appContext.currentActivity ?: return@Function false
      return@Function Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        activity.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
    }

    Function("setAutoEnterEnabled") { enabled: Boolean, aspectWidth: Int?, aspectHeight: Int? ->
      val activity = appContext.currentActivity ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val ratio = Rational((aspectWidth ?: 9).coerceAtLeast(1), (aspectHeight ?: 16).coerceAtLeast(1))
      activity.runOnUiThread {
        try {
          val builder = PictureInPictureParams.Builder().setAspectRatio(ratio)
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setAutoEnterEnabled(enabled)
          }
          activity.setPictureInPictureParams(builder.build())
        } catch (_: Throwable) {
          // Ignore if activity is finishing or PiP is disallowed
        }
      }
      return@Function true
    }

    Function("enterPictureInPicture") { aspectWidth: Int?, aspectHeight: Int? ->
      val activity = appContext.currentActivity ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val ratio = Rational((aspectWidth ?: 9).coerceAtLeast(1), (aspectHeight ?: 16).coerceAtLeast(1))
      var entered = false
      activity.runOnUiThread {
        try {
          val params = PictureInPictureParams.Builder()
            .setAspectRatio(ratio)
            .build()
          entered = activity.enterPictureInPictureMode(params)
        } catch (_: Throwable) {
          entered = false
        }
      }
      return@Function entered
    }

    Function("exitPictureInPicture") {
      return@Function false
    }
  }
}
