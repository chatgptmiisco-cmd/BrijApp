Pod::Spec.new do |s|
  s.name           = 'ExpoBhajanEngine'
  s.version        = '0.1.0'
  s.summary        = 'Mera Bhajan on-device music engine (Mode A)'
  s.description    = 'Analyses a recorded bhajan and arranges accompaniment around the singer\'s own voice, entirely on the phone.'
  s.license        = { :type => 'Proprietary' }
  s.author         = 'Mera Brij'
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'local' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17',
    'HEADER_SEARCH_PATHS' => '"$(PODS_TARGET_SRCROOT)/../cpp"'
  }
  # The shared C++ engine lives one level up so Android and iOS compile the very same code.
  s.source_files = '*.{h,m,mm,swift}', '../cpp/{dsp,analysis,synth,engine}.{h,cpp}'
  s.public_header_files = 'BhajanEngineBridge.h'
  s.private_header_files = '../cpp/*.h'
end
