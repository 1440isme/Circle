package expo.modules.nativepip

import android.app.Activity
import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import android.util.Rational
import androidx.core.app.OnPictureInPictureModeChangedProvider
import androidx.core.app.PictureInPictureModeChangedInfo
import androidx.core.util.Consumer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TAG = "ExpoNativePip"
private const val PIP_CHANGE_EVENT = "onPipChange"

/** Keeps a call visible in a system window when the member leaves the app during the call. */
class ExpoNativePipModule : Module() {
  private var isCallActive = false
  private var observedActivity: Activity? = null
  private val pipListener = Consumer<PictureInPictureModeChangedInfo> { info ->
    sendEvent(PIP_CHANGE_EVENT, mapOf("isInPictureInPicture" to info.isInPictureInPictureMode))
  }

  override fun definition() = ModuleDefinition {
    Name("ExpoNativePip")

    Events(PIP_CHANGE_EVENT)

    Function("setCallActive") { active: Boolean ->
      isCallActive = active
      val activity = appContext.currentActivity ?: return@Function Unit
      activity.runOnUiThread { applyToActivity(activity) }
    }

    // Android 12 and later enter on their own through setAutoEnterEnabled.
    OnUserLeavesActivity {
      val activity = appContext.currentActivity
      if (isCallActive && activity != null && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
        enterPictureInPicture(activity)
      }
    }

    OnActivityDestroys {
      stopObserving()
    }
  }

  private fun isSupported(activity: Activity): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      activity.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)

  private fun applyToActivity(activity: Activity) {
    if (!isSupported(activity)) return
    if (isCallActive) observe(activity) else stopObserving()
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    try {
      activity.setPictureInPictureParams(
        PictureInPictureParams.Builder()
          .setAspectRatio(Rational(9, 16))
          .setAutoEnterEnabled(isCallActive)
          .build()
      )
    } catch (error: IllegalStateException) {
      Log.w(TAG, "Picture-in-picture is unavailable", error)
    }
  }

  private fun enterPictureInPicture(activity: Activity) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !isSupported(activity)) return
    try {
      activity.enterPictureInPictureMode(
        PictureInPictureParams.Builder().setAspectRatio(Rational(9, 16)).build()
      )
    } catch (error: IllegalStateException) {
      Log.w(TAG, "Picture-in-picture is unavailable", error)
    }
  }

  private fun observe(activity: Activity) {
    if (observedActivity === activity) return
    stopObserving()
    (activity as? OnPictureInPictureModeChangedProvider)?.addOnPictureInPictureModeChangedListener(pipListener)
    observedActivity = activity
  }

  private fun stopObserving() {
    (observedActivity as? OnPictureInPictureModeChangedProvider)?.removeOnPictureInPictureModeChangedListener(pipListener)
    observedActivity = null
  }
}
