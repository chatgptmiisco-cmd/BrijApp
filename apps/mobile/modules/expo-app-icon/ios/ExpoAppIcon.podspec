Pod::Spec.new do |s|
  s.name           = 'ExpoAppIcon'
  s.version        = '0.1.0'
  s.summary        = 'Switch the app icon between bundled alternate icons'
  s.description    = 'Thin wrapper over UIApplication alternate icons for Mera Brij.'
  s.license        = { :type => 'Proprietary' }
  s.author         = 'Mera Brij'
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'local' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files = '*.{h,m,mm,swift}'
end
