import ExpoModulesCore
import UIKit

public final class NativePillBarView: ExpoView, UITabBarDelegate {
  private let tabBar = UITabBar()
  private let onSelect = EventDispatcher()

  private var items: [NativePillBarItem] = []
  private var tabBarItems: [UITabBarItem] = []
  private var pendingSelectedIndex: Int = 0
  private var accentColor: UIColor = .systemGreen

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    clipsToBounds = false

    tabBar.delegate = self
    tabBar.translatesAutoresizingMaskIntoConstraints = true
    tabBar.tintColor = accentColor
    tabBar.itemPositioning = .automatic
    addSubview(tabBar)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    tabBar.frame = bounds
  }

  func setItems(_ nextItems: [NativePillBarItem]) {
    let keysChanged = nextItems.map(\.key) != items.map(\.key)
      || nextItems.map(\.title) != items.map(\.title)
      || nextItems.map(\.symbol) != items.map(\.symbol)
      || nextItems.map(\.selectedSymbol) != items.map(\.selectedSymbol)
    items = nextItems

    guard keysChanged || tabBarItems.isEmpty else { return }

    tabBarItems = items.enumerated().map { index, item in
      let normalImage = makeSymbolImage(name: item.symbol)
      let selectedImage = makeSymbolImage(name: item.selectedSymbol ?? item.symbol)
      let tabItem = UITabBarItem(title: item.title, image: normalImage, selectedImage: selectedImage)
      tabItem.tag = index
      tabItem.accessibilityLabel = item.accessibilityLabel
      return tabItem
    }

    tabBar.setItems(tabBarItems, animated: false)
    applySelectedIndex(pendingSelectedIndex)
  }

  func setSelectedIndex(_ index: Int) {
    pendingSelectedIndex = index
    applySelectedIndex(index)
  }

  func setColorScheme(_ scheme: String) {
    switch scheme {
    case "dark":
      overrideUserInterfaceStyle = .dark
      tabBar.overrideUserInterfaceStyle = .dark
    case "light":
      overrideUserInterfaceStyle = .light
      tabBar.overrideUserInterfaceStyle = .light
    default:
      overrideUserInterfaceStyle = .unspecified
      tabBar.overrideUserInterfaceStyle = .unspecified
    }
  }

  func setAccentTintColor(_ color: UIColor?) {
    accentColor = color ?? .systemGreen
    tabBar.tintColor = accentColor
  }

  private func applySelectedIndex(_ index: Int) {
    if index >= 0 && index < tabBarItems.count {
      let target = tabBarItems[index]
      if tabBar.selectedItem !== target {
        tabBar.selectedItem = target
      }
    } else {
      tabBar.selectedItem = nil
    }
  }

  private func makeSymbolImage(name: String) -> UIImage {
    let base = UIImage(systemName: name)
      ?? UIImage(systemName: "circle")
      ?? UIImage()
    return base.withRenderingMode(.alwaysTemplate)
  }

  public func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
    let index = item.tag
    let reselected = (index == pendingSelectedIndex)
    pendingSelectedIndex = index

    guard index >= 0, index < items.count else { return }
    onSelect([
      "index": index,
      "key": items[index].key,
      "reselected": reselected,
    ])
  }
}
