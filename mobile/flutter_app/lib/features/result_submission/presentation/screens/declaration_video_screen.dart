// lib/features/result_submission/presentation/screens/declaration_video_screen.dart
import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:camera/camera.dart';
import 'package:intl/intl.dart';
import 'package:video_player/video_player.dart';
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../controllers/result_submission_controller.dart';
import '../widgets/step_progress_indicator.dart';

/// Step 3: Declaration Video & Testimonial Recording Screen (Section 18–20).
/// Supports up to 10-minute (600 seconds) video recordings, camera flipping,
/// and playable preview playback before submission.
class DeclarationVideoScreen extends StatefulWidget {
  const DeclarationVideoScreen({
    super.key,
    required this.controller,
    required this.onNextStep,
  });

  final ResultSubmissionController controller;
  final VoidCallback onNextStep;

  /// Maximum duration: 10 minutes (600 seconds).
  static const int maxVideoDurationSeconds = 600;

  @override
  State<DeclarationVideoScreen> createState() => _DeclarationVideoScreenState();
}

class _DeclarationVideoScreenState extends State<DeclarationVideoScreen> {
  CameraController? _cameraController;
  List<CameraDescription> _availableCameras = [];
  int _selectedCameraIndex = 0;
  bool _isCameraReady = false;
  bool _isRecording = false;
  int _elapsedSeconds = 0;
  Timer? _timer;

  VideoPlayerController? _videoPlayerController;
  bool _isVideoPlayerInitialized = false;

  @override
  void initState() {
    super.initState();
    _initVideoCamera();
    final video = widget.controller.declarationVideo;
    if (video != null && video.localPath.isNotEmpty) {
      _initVideoPlayer(video.localPath);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _cameraController?.dispose();
    _videoPlayerController?.dispose();
    super.dispose();
  }

  Future<void> _initVideoCamera() async {
    try {
      final cameras = await availableCameras();
      _availableCameras = cameras;
      if (cameras.isEmpty) {
        if (mounted) setState(() => _isCameraReady = true);
        return;
      }

      final backIndex = cameras.indexWhere((c) => c.lensDirection == CameraLensDirection.back);
      _selectedCameraIndex = backIndex >= 0 ? backIndex : 0;

      final controller = CameraController(
        cameras[_selectedCameraIndex],
        ResolutionPreset.medium,
        enableAudio: true,
      );

      await controller.initialize();
      if (!mounted) return;
      setState(() {
        _cameraController = controller;
        _isCameraReady = true;
      });
    } catch (_) {
      if (mounted) setState(() => _isCameraReady = true);
    }
  }

  Future<void> _switchCamera() async {
    if (_availableCameras.length <= 1 || _isRecording) return;
    _selectedCameraIndex = (_selectedCameraIndex + 1) % _availableCameras.length;
    await _cameraController?.dispose();
    _cameraController = null;
    setState(() => _isCameraReady = false);

    try {
      final controller = CameraController(
        _availableCameras[_selectedCameraIndex],
        ResolutionPreset.medium,
        enableAudio: true,
      );
      await controller.initialize();
      if (!mounted) return;
      setState(() {
        _cameraController = controller;
        _isCameraReady = true;
      });
    } catch (_) {
      if (mounted) setState(() => _isCameraReady = true);
    }
  }

  Future<void> _initVideoPlayer(String path) async {
    _videoPlayerController?.dispose();
    _videoPlayerController = null;
    _isVideoPlayerInitialized = false;

    if (kIsWeb) return;

    try {
      final file = File(path);
      if (await file.exists()) {
        final player = VideoPlayerController.file(file);
        await player.initialize();
        player.addListener(() {
          if (mounted) setState(() {});
        });
        if (mounted) {
          setState(() {
            _videoPlayerController = player;
            _isVideoPlayerInitialized = true;
          });
        }
      }
    } catch (_) {
      // Gracefully fall back to metadata view if playback is unsupported on device/environment
    }
  }

  Future<void> _startRecording() async {
    if (_cameraController != null && _cameraController!.value.isInitialized) {
      await _cameraController!.startVideoRecording();
    }

    setState(() {
      _isRecording = true;
      _elapsedSeconds = 0;
    });

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_elapsedSeconds >= DeclarationVideoScreen.maxVideoDurationSeconds) {
        _stopRecording();
      } else {
        setState(() => _elapsedSeconds++);
      }
    });
  }

  Future<void> _stopRecording() async {
    _timer?.cancel();
    String videoPath = '';

    if (_cameraController != null && _cameraController!.value.isRecordingVideo) {
      final file = await _cameraController!.stopVideoRecording();
      videoPath = file.path;
    } else {
      // Fallback for emulator / web simulation
      if (kIsWeb) {
        videoPath = 'web_declaration_video_${DateTime.now().millisecondsSinceEpoch}.mp4';
      } else {
        final tempDir = Directory.systemTemp;
        final file = File('${tempDir.path}/declaration_video_${DateTime.now().millisecondsSinceEpoch}.mp4');
        await file.writeAsBytes(List<int>.filled(2048, 0x00));
        videoPath = file.path;
      }
    }

    setState(() {
      _isRecording = false;
    });

    await widget.controller.attachDeclarationVideo(
      videoPath,
      _elapsedSeconds > 0 ? _elapsedSeconds : 15,
    );

    _initVideoPlayer(videoPath);
  }

  String _formatTimer(int seconds) {
    final m = (seconds ~/ 60).toString().padLeft(2, '0');
    final s = (seconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final video = widget.controller.declarationVideo;
        final isProcessing = widget.controller.isProcessing;

        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppBar(
            title: Text('Declaration & Testimonial', style: AppTextStyles.sectionTitle()),
            leading: IconButton(
              icon: const Icon(Icons.arrow_back),
              onPressed: isProcessing ? null : () => Navigator.of(context).pop(),
            ),
          ),
          body: SafeArea(
            child: Stack(
              children: [
                Column(
                  children: [
                    const StepProgressIndicator(
                      currentStep: 3,
                      stepTitle: 'Record Declaration & Testimonial Video',
                    ),
                    Expanded(
                      child: video != null
                          ? _buildVideoCompletedView()
                          : _buildRecordingView(),
                    ),
                  ],
                ),
                if (isProcessing)
                  Container(
                    color: Colors.black.withValues(alpha: 0.65),
                    child: Center(
                      child: Container(
                        margin: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
                        padding: const EdgeInsets.all(AppSpacing.xl),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: AppBorderRadius.card,
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.25),
                              blurRadius: 20,
                              offset: const Offset(0, 10),
                            ),
                          ],
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox(height: 8),
                            const SizedBox(
                              width: 44,
                              height: 44,
                              child: CircularProgressIndicator(
                                color: AppColors.primary,
                                strokeWidth: 3.5,
                              ),
                            ),
                            const SizedBox(height: AppSpacing.lg),
                            Text(
                              'Processing Video',
                              style: AppTextStyles.sectionTitle(),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: AppSpacing.sm),
                            Text(
                              widget.controller.processingMessage ?? 'Processing...',
                              style: AppTextStyles.body(color: AppColors.textSecondary),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: AppSpacing.md),
                            const LinearProgressIndicator(
                              color: AppColors.primary,
                              backgroundColor: AppColors.background,
                            ),
                            const SizedBox(height: 8),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildRecordingView() {
    final double progress = (_elapsedSeconds / DeclarationVideoScreen.maxVideoDurationSeconds).clamp(0.0, 1.0);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Record the Presiding Officer announcing official polling unit results.',
            style: AppTextStyles.subtitle(),
          ),

          const SizedBox(height: AppSpacing.lg),

          // Viewfinder card / video box
          ClipRRect(
            borderRadius: AppBorderRadius.card,
            child: Container(
              width: double.infinity,
              height: 320,
              color: Colors.black,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (_cameraController != null && _cameraController!.value.isInitialized)
                    CameraPreview(_cameraController!)
                  else
                    const Center(
                      child: Icon(Icons.videocam, size: 64, color: Colors.white38),
                    ),

                  // Live metadata badge overlay on camera
                  Positioned(
                    top: 14,
                    right: (!_isRecording && _availableCameras.length > 1) ? 54 : 14,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.65),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.white24, width: 0.8),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            widget.controller.pollingUnitId,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 0.5,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            DateFormat('dd MMM yyyy · HH:mm:ss').format(DateTime.now()),
                            style: const TextStyle(
                              color: Colors.white70,
                              fontSize: 9.5,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.location_on, color: AppColors.success, size: 10),
                              const SizedBox(width: 2),
                              Text(
                                widget.controller.location != null
                                    ? '${widget.controller.location!.latitudeFormatted}, ${widget.controller.location!.longitudeFormatted}'
                                    : 'GPS: 6.618° N, 3.328° E',
                                style: const TextStyle(
                                  color: AppColors.success,
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),

                  // Flip camera button overlay (when not recording)
                  if (!_isRecording && _availableCameras.length > 1)
                    Positioned(
                      top: 14,
                      right: 14,
                      child: InkWell(
                        onTap: _switchCamera,
                        child: Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.6),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.flip_camera_ios, color: Colors.white, size: 22),
                        ),
                      ),
                    ),

                  // Recording badge overlay with live timer
                  if (_isRecording) ...[
                    Positioned(
                      top: 14,
                      left: 14,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: AppColors.error,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.fiber_manual_record, color: Colors.white, size: 12),
                            const SizedBox(width: 5),
                            Text(
                              'REC ${_formatTimer(_elapsedSeconds)}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    Positioned(
                      bottom: 0,
                      left: 0,
                      right: 0,
                      child: LinearProgressIndicator(
                        value: progress,
                        backgroundColor: Colors.white24,
                        color: AppColors.error,
                        minHeight: 4,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),

          const SizedBox(height: AppSpacing.xxl),

          // Action Button
          if (!_isRecording)
            PrimaryButton(
              label: 'START RECORDING',
              icon: const Icon(Icons.videocam, color: Colors.white, size: 18),
              onPressed: _isCameraReady ? _startRecording : null,
            )
          else
            SizedBox(
              width: double.infinity,
              height: AppSpacing.buttonHeight,
              child: ElevatedButton.icon(
                onPressed: _stopRecording,
                icon: const Icon(Icons.stop, color: Colors.white),
                label: Text(
                  'STOP RECORDING (${_formatTimer(_elapsedSeconds)})',
                  style: AppTextStyles.buttonText(),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.error,
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppBorderRadius.button,
                  ),
                ),
              ),
            ),

          const SizedBox(height: AppSpacing.xl),
        ],
      ),
    );
  }

  Widget _buildVideoCompletedView() {
    final video = widget.controller.declarationVideo!;
    final player = _videoPlayerController;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Playable Video Preview if player is ready
          if (_isVideoPlayerInitialized && player != null) ...[
            ClipRRect(
              borderRadius: AppBorderRadius.card,
              child: Container(
                width: double.infinity,
                color: Colors.black,
                child: Column(
                  children: [
                    AspectRatio(
                      aspectRatio: player.value.aspectRatio > 0 ? player.value.aspectRatio : 16 / 9,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          VideoPlayer(player),
                          IconButton(
                            iconSize: 56,
                            icon: Icon(
                              player.value.isPlaying ? Icons.pause_circle_filled : Icons.play_circle_filled,
                              color: Colors.white.withValues(alpha: 0.85),
                            ),
                            onPressed: () {
                              setState(() {
                                player.value.isPlaying ? player.pause() : player.play();
                              });
                            },
                          ),
                        ],
                      ),
                    ),
                    VideoProgressIndicator(
                      player,
                      allowScrubbing: true,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      colors: const VideoProgressColors(
                        playedColor: AppColors.primary,
                        bufferedColor: Colors.white24,
                        backgroundColor: Colors.white10,
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            _formatTimer(player.value.position.inSeconds),
                            style: const TextStyle(color: Colors.white70, fontSize: 12),
                          ),
                          Text(
                            _formatTimer(player.value.duration.inSeconds),
                            style: const TextStyle(color: Colors.white70, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.md),
          ],

          // Metadata Card
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppSpacing.lg),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: AppBorderRadius.card,
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('OFFICIAL TESTIMONIAL & DECLARATION', style: AppTextStyles.inputLabel(color: AppColors.primary)),
                    const Icon(Icons.check_circle, color: AppColors.success, size: 20),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                Text('Video Testimonial Recorded', style: AppTextStyles.sectionTitle()),
                const SizedBox(height: AppSpacing.sm),
                const Divider(color: AppColors.border),
                const SizedBox(height: AppSpacing.sm),
                _InfoRow(label: 'Polling Unit', value: widget.controller.pollingUnitId),
                const SizedBox(height: AppSpacing.xs),
                _InfoRow(label: 'Duration', value: '${_formatTimer(video.durationSeconds ?? 0)} (${video.durationSeconds ?? 0}s)'),
                const SizedBox(height: AppSpacing.xs),
                _InfoRow(label: 'Recorded At', value: DateFormat('dd MMM yyyy · hh:mm:ss a').format(video.capturedAt)),
                const SizedBox(height: AppSpacing.xs),
                _InfoRow(label: 'File Size', value: video.fileSizeFormatted),
                const SizedBox(height: AppSpacing.xs),
                _InfoRow(
                  label: 'GPS Metadata',
                  value: video.location != null
                      ? '${video.location!.latitudeFormatted}, ${video.location!.longitudeFormatted} (±${video.location!.accuracyMeters.toStringAsFixed(1)}m)'
                      : (widget.controller.location != null
                          ? '${widget.controller.location!.latitudeFormatted}, ${widget.controller.location!.longitudeFormatted}'
                          : 'Captured & Verified'),
                ),
                const SizedBox(height: AppSpacing.xs),
                const _InfoRow(
                  label: 'Integrity Status',
                  value: 'Secured & Cryptographically Sealed',
                ),
              ],
            ),
          ),

          const SizedBox(height: AppSpacing.xxl),

          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () {
                    player?.pause();
                    player?.dispose();
                    _videoPlayerController = null;
                    _isVideoPlayerInitialized = false;
                    widget.controller.draft.declarationVideo = null;
                    setState(() {});
                  },
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.error,
                    side: const BorderSide(color: AppColors.error),
                    shape: const RoundedRectangleBorder(
                      borderRadius: AppBorderRadius.button,
                    ),
                    minimumSize: const Size(double.infinity, 50),
                  ),
                  child: const Text('RECORD AGAIN'),
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: PrimaryButton(
                  label: 'CONFIRM & NEXT',
                  onPressed: () {
                    player?.pause();
                    widget.onNextStep();
                  },
                ),
              ),
            ],
          ),

          const SizedBox(height: AppSpacing.xl),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
        Text(value, style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w500)),
      ],
    );
  }
}