Pod::Spec.new do |s|
  s.name           = 'SoundMeter'
  s.version        = '1.0.0'
  s.summary        = 'Measures how loud and how high a song sounds'
  s.author         = 'MusikApp'
  s.homepage       = 'https://example.com'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
