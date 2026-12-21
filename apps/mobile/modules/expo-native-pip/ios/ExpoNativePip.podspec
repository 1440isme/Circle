Pod::Spec.new do |s|
  s.name           = 'ExpoNativePip'
  s.version        = '0.1.0'
  s.summary        = 'Native OS Picture-in-Picture support for CIRCLE video calls.'
  s.homepage       = 'https://joincircle.live'
  s.license        = 'MIT'
  s.author         = 'CIRCLE'
  s.platform       = :ios, '15.1'
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.source_files   = '**/*.{h,m,mm,swift}'
  s.dependency 'ExpoModulesCore'
end
