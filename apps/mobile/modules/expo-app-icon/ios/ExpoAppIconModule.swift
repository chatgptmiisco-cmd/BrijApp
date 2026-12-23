import ExpoModulesCore
import UIKit

/// Switches the app icon with UIApplication alternate icons. The icons themselves are the
/// `<id>.appiconset` entries the `plugins/app-icons` config plugin adds to the asset catalog.
/// iOS remembers the choice itself (`alternateIconName`); `nil` is the primary icon.
/// NOTE: like the other iOS code in this repo it has not been compiled on a Mac yet.
public class ExpoAppIconModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoAppIcon")

    Function("isSupported") { () -> Bool in
      return Self.onMain { UIApplication.shared.supportsAlternateIcons }
    }

    Function("getActiveIcon") { () -> String? in
      return Self.onMain { UIApplication.shared.alternateIconName }
    }

    AsyncFunction("setActiveIcon") { (name: String?, promise: Promise) in
      DispatchQueue.main.async {
        let app = UIApplication.shared
        guard app.supportsAlternateIcons else {
          promise.reject("ERR_APP_ICON_UNSUPPORTED", "This device does not allow changing the app icon")
          return
        }
        app.setAlternateIconName(name) { error in
          if let error = error {
            promise.reject("ERR_APP_ICON_FAILED", error.localizedDescription)
          } else {
            promise.resolve(app.alternateIconName)
          }
        }
      }
    }
  }

  private static func onMain<T>(_ work: () -> T) -> T {
    if Thread.isMainThread { return work() }
    return DispatchQueue.main.sync(execute: work)
  }
}
