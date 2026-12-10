Pod::Spec.new do |s|
  s.name           = 'ExpoNativePillBar'
  s.version        = '1.0.0'
  s.summary        = 'Native iOS 26+ Liquid Glass interactive pill bar for CIRCLE mobile'
  s.description    = 'Wraps UIKit UISegmentedControl for native iOS 26+ Liquid Glass capsule rendering and interactive finger-drag scrubbing.'
  s.author         = 'CIRCLE'
  s.homepage       = 'https://joincircle.live'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'
end
