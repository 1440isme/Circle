import ExpoModulesCore
import UIKit

public struct NativePillBarItem: Record {
  public init() {}

  @Field
  var key: String = ""

  @Field
  var title: String?

  @Field
  var symbol: String = ""

  @Field
  var selectedSymbol: String?

  @Field
  var accessibilityLabel: String = ""
}

public final class ExpoNativePillBarModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoNativePillBar")

    Function("isLiquidGlassPillSupported") { () -> Bool in
      if #available(iOS 26.0, *) {
        return true
      }
      return false
    }

    View(NativePillBarView.self) {
      Events("onSelect")

      Prop("items") { (view: NativePillBarView, items: [NativePillBarItem]) in
        view.setItems(items)
      }

      Prop("selectedIndex") { (view: NativePillBarView, index: Int) in
        view.setSelectedIndex(index)
      }

      Prop("colorScheme") { (view: NativePillBarView, scheme: String) in
        view.setColorScheme(scheme)
      }

      Prop("tintColor") { (view: NativePillBarView, color: UIColor?) in
        view.setAccentTintColor(color)
      }
    }
  }
}
