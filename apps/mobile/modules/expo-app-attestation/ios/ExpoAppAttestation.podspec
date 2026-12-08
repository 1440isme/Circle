Pod::Spec.new do |s|
  s.name           = 'ExpoAppAttestation'
  s.version        = '1.0.0'
  s.summary        = 'App Attest bridge for CIRCLE mobile attestation'
  s.description    = 'App Attest (DeviceCheck) proofs verified by the CIRCLE backend (issue #251).'
  s.author         = 'CIRCLE'
  s.homepage       = 'https://joincircle.live'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.frameworks = 'DeviceCheck', 'CryptoKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'
end
