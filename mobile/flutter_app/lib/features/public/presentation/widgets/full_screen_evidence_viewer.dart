// mobile/flutter_app/lib/features/public/presentation/widgets/full_screen_evidence_viewer.dart
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class FullScreenEvidenceViewer extends StatefulWidget {
  const FullScreenEvidenceViewer({
    super.key,
    required this.imageUrl,
    required this.stationTitle,
    required this.delimitationCode,
    this.sha256,
  });

  final String imageUrl;
  final String stationTitle;
  final String delimitationCode;
  final String? sha256;

  static void show(
    BuildContext context, {
    required String imageUrl,
    required String stationTitle,
    required String delimitationCode,
    String? sha256,
  }) {
    Navigator.of(context).push(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => FullScreenEvidenceViewer(
          imageUrl: imageUrl,
          stationTitle: stationTitle,
          delimitationCode: delimitationCode,
          sha256: sha256,
        ),
      ),
    );
  }

  @override
  State<FullScreenEvidenceViewer> createState() => _FullScreenEvidenceViewerState();
}

class _FullScreenEvidenceViewerState extends State<FullScreenEvidenceViewer> {
  final TransformationController _transformController = TransformationController();
  int _quarterTurns = 0;

  void _rotateClockwise() {
    setState(() {
      _quarterTurns = (_quarterTurns + 1) % 4;
    });
  }

  void _resetZoom() {
    setState(() {
      _quarterTurns = 0;
      _transformController.value = Matrix4.identity();
    });
  }

  void _copyHash() {
    if (widget.sha256 != null) {
      Clipboard.setData(ClipboardData(text: widget.sha256!));
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('SHA-256 hash copied to clipboard.')),
      );
    }
  }

  @override
  void dispose() {
    _transformController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black87,
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              header: true,
              label: 'Form EC8A: ${widget.delimitationCode}',
              child: Text(
                'Form EC8A: ${widget.delimitationCode}',
                style: AppTextStyles.bodyMedium(color: Colors.white).copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            Text(
              widget.stationTitle,
              style: AppTextStyles.caption(color: Colors.white70),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.rotate_right, color: Colors.white),
            tooltip: 'Rotate 90° Clockwise',
            onPressed: _rotateClockwise,
          ),
          IconButton(
            icon: const Icon(Icons.restart_alt, color: Colors.white),
            tooltip: 'Reset Zoom & Orientation',
            onPressed: _resetZoom,
          ),
          if (widget.sha256 != null)
            IconButton(
              icon: const Icon(Icons.fingerprint, color: Colors.white),
              tooltip: 'Copy SHA-256 Digest',
              onPressed: _copyHash,
            ),
          IconButton(
            icon: const Icon(Icons.close, color: Colors.white),
            tooltip: 'Close Document Viewer',
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
      body: Stack(
        children: [
          Center(
            child: InteractiveViewer(
              transformationController: _transformController,
              minScale: 0.5,
              maxScale: 10.0,
              panEnabled: true,
              scaleEnabled: true,
              child: RotatedBox(
                quarterTurns: _quarterTurns,
                child: Image.network(
                  widget.imageUrl,
                  fit: BoxFit.contain,
                  loadingBuilder: (context, child, progress) {
                    if (progress == null) return child;
                    final total = progress.expectedTotalBytes;
                    final loaded = progress.cumulativeBytesLoaded;
                    final pct = total != null ? (loaded / total) : null;
                    return Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircularProgressIndicator(
                            value: pct,
                            color: AppColors.primary,
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'Loading original EC8A document...',
                            style: AppTextStyles.bodySmall(color: Colors.white70),
                          ),
                        ],
                      ),
                    );
                  },
                  errorBuilder: (context, error, stackTrace) {
                    return Container(
                      padding: const EdgeInsets.all(24),
                      margin: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: Colors.grey.shade900,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.broken_image_outlined, size: 64, color: Colors.white54),
                          const SizedBox(height: 16),
                          Text(
                            'EC8A Form Sheet Scanned Document',
                            style: AppTextStyles.bodyMedium(color: Colors.white).copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Station Delimitation: ${widget.delimitationCode}',
                            style: AppTextStyles.caption(color: Colors.white70),
                          ),
                          if (widget.sha256 != null) ...[
                            const SizedBox(height: 12),
                            Text(
                              'SHA-256 Digest: ${widget.sha256}',
                              style: AppTextStyles.caption(color: Colors.white54).copyWith(
                                fontFamily: 'monospace',
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
              ),
            ),
          ),

          // Bottom Controls Overlay
          Positioned(
            bottom: 24,
            left: 0,
            right: 0,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: Colors.black87,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: Colors.white24),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      icon: const Icon(Icons.zoom_out, color: Colors.white),
                      tooltip: 'Zoom Out',
                      onPressed: () {
                        final current = _transformController.value;
                        _transformController.value = current.scaled(0.8, 0.8);
                      },
                    ),
                    IconButton(
                      icon: const Icon(Icons.zoom_in, color: Colors.white),
                      tooltip: 'Zoom In',
                      onPressed: () {
                        final current = _transformController.value;
                        _transformController.value = current.scaled(1.25, 1.25);
                      },
                    ),
                    const SizedBox(width: 8),
                    Container(width: 1, height: 24, color: Colors.white24),
                    const SizedBox(width: 8),
                    IconButton(
                      icon: const Icon(Icons.rotate_right, color: Colors.white),
                      tooltip: 'Rotate 90°',
                      onPressed: _rotateClockwise,
                    ),
                    IconButton(
                      icon: const Icon(Icons.center_focus_strong, color: Colors.white),
                      tooltip: 'Reset View',
                      onPressed: _resetZoom,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
