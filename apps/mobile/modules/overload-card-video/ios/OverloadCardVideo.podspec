# Pitch 28 R1 (spec §21.3, RD-33): the on-device progress-card video
# compositor. AVFoundation and Core Image only; no third-party code.
Pod::Spec.new do |s|
  s.name           = 'OverloadCardVideo'
  s.version        = '1.0.0'
  s.summary        = 'Composites an Overload progress card onto a video, on the device.'
  s.description    = s.summary
  s.license        = { :type => 'UNLICENSED' }
  s.author         = 'Overload'
  s.homepage       = 'https://overloadtraining.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.frameworks = 'AVFoundation', 'CoreImage', 'ImageIO'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
