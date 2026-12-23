package expo.modules.appicon

import android.content.ComponentName
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppIconException(code: String, message: String) : CodedException(code, message, null)

/**
 * Switches the launcher icon by enabling exactly one of the `<activity-alias>` entries named `AppIcon_<id>` that the
 * `plugins/app-icons` config plugin adds to the manifest (`AppIcon_default` is the default icon, reported as null).
 * The enabled alias is stored by the package manager, so the choice survives restarts, updates and reboots.
 */
class ExpoAppIconModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw AppIconException("ERR_APP_ICON_NO_CONTEXT", "No Android context")

  override fun definition() = ModuleDefinition {
    Name("ExpoAppIcon")

    Function("isSupported") { aliases().any { idOf(it) == DEFAULT } }

    Function("getActiveIcon") { activeId() }

    AsyncFunction("setActiveIcon") { name: String? ->
      val target = name ?: DEFAULT
      val all = aliases()
      val chosen = all.firstOrNull { idOf(it) == target }
        ?: throw AppIconException("ERR_APP_ICON_UNKNOWN", "Icon '$target' is not bundled in this build")
      val pm = context.packageManager
      // Enable the new entry first so the app never has zero launcher entries, then disable the others.
      pm.setComponentEnabledSetting(component(chosen), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
      for (other in all) {
        if (other.name == chosen.name) continue
        pm.setComponentEnabledSetting(component(other), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
      }
      activeId()
    }
  }

  private fun component(info: ActivityInfo) = ComponentName(context.packageName, info.name)

  private fun idOf(info: ActivityInfo): String = info.name.substringAfterLast(PREFIX)

  /** Every launcher alias this build declares, enabled or not. */
  @Suppress("DEPRECATION")
  private fun aliases(): List<ActivityInfo> {
    val pm = context.packageManager
    val flags = PackageManager.GET_ACTIVITIES or PackageManager.MATCH_DISABLED_COMPONENTS
    val info = pm.getPackageInfo(context.packageName, flags)
    return (info.activities ?: emptyArray()).filter { it.targetActivity != null && it.name.contains(PREFIX) }
  }

  /** Active icon id, or null for the default icon. */
  private fun activeId(): String? {
    val pm = context.packageManager
    val active = aliases().firstOrNull {
      when (pm.getComponentEnabledSetting(component(it))) {
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
        PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> it.enabled // the manifest's own android:enabled
        else -> false
      }
    }
    val id = active?.let { idOf(it) }
    return if (id == null || id == DEFAULT) null else id
  }

  private companion object {
    const val PREFIX = "AppIcon_"
    const val DEFAULT = "default"
  }
}
