import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, CameraOff, ImageUp, QrCode } from 'lucide-react';
import jsQR from 'jsqr';
import { useToast } from '@/components/ui/Toast';

interface QrCodeScannerBoxProps {
  onDetected: (payload: string) => void;
  isBusy?: boolean;
  compact?: boolean;
}

export function QrCodeScannerBox({
  onDetected,
  isBusy = false,
  compact = false,
}: QrCodeScannerBoxProps) {
  const { showToast } = useToast();

  const [cameraActive, setCameraActive] = useState(false);
  const [isReadingImage, setIsReadingImage] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<number | null>(null);
  const onDetectedRef = useRef(onDetected);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopCamera = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const decodeVideoFrame = (): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return null;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' });
    return decoded?.data?.trim() || null;
  };

  const handleToggleCamera = async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Live camera is unavailable here. Upload a QR image or enter the code below.', 'info');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      intervalRef.current = window.setInterval(() => {
        const value = decodeVideoFrame();
        if (value) {
          stopCamera();
          onDetectedRef.current(value);
        }
      }, 280);
    } catch {
      showToast('Camera access was not granted. You can upload a QR image or enter the code manually.', 'info');
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsReadingImage(true);
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const offscreen = document.createElement('canvas');
        offscreen.width = width;
        offscreen.height = height;
        const ctx = offscreen.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          showToast('Unable to inspect that image right now.', 'error');
          return;
        }

        // Fill white behind transparent QR PNGs for reliable contrast
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const imageData = ctx.getImageData(0, 0, width, height);
        const result = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
        if (result?.data?.trim()) {
          stopCamera();
          onDetectedRef.current(result.data.trim());
        } else {
          showToast('No QR code could be read from that image. Try a clearer image or enter the code manually.', 'error');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
        setIsReadingImage(false);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setIsReadingImage(false);
      showToast('Please select a valid PNG or JPG image containing a QR code.', 'error');
    };

    img.src = objectUrl;
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center bg-[#164225] text-center text-white ${
        compact ? 'rounded-xl px-4 py-6' : 'px-6 py-10 sm:py-14'
      }`}
    >
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Viewfinder Box */}
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-white/10 p-3 ${
          compact ? 'h-40 w-40' : 'h-52 w-52'
        }`}
      >
        <span className="pointer-events-none absolute top-0 left-0 h-7 w-7 rounded-tl-xl border-t-4 border-l-4 border-[#4ade80]" />
        <span className="pointer-events-none absolute top-0 right-0 h-7 w-7 rounded-tr-xl border-t-4 border-r-4 border-[#4ade80]" />
        <span className="pointer-events-none absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-4 border-l-4 border-[#4ade80]" />
        <span className="pointer-events-none absolute right-0 bottom-0 h-7 w-7 rounded-br-xl border-r-4 border-b-4 border-[#4ade80]" />

        {cameraActive ? (
          <video
            ref={videoRef}
            muted
            playsInline
            className="h-full w-full rounded-xl object-cover"
          />
        ) : (
          <div
            className={`flex items-center justify-center rounded-xl bg-white text-brand-deep shadow-lg ${
              compact ? 'h-32 w-32' : 'h-40 w-40'
            }`}
          >
            <QrCode className={compact ? 'h-20 w-20' : 'h-28 w-28'} />
          </div>
        )}
      </div>

      <p className="mt-4 text-xs font-medium text-emerald-100 sm:text-sm">
        {cameraActive
          ? 'Point your camera at the dispatch QR ticket'
          : 'Scan using your camera or upload the QR ticket image'}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleToggleCamera()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50 cursor-pointer"
        >
          {cameraActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          <span>{cameraActive ? 'Stop Camera' : 'Start Camera Scan'}</span>
        </button>

        <label className="inline-flex items-center gap-2 rounded-xl bg-brand-gold px-4 py-2 text-xs font-bold text-brand-deep hover:bg-[#eab308] cursor-pointer">
          <ImageUp className="h-4 w-4" />
          <span>{isReadingImage ? 'Reading QR...' : 'Upload QR Image'}</span>
          <input
            type="file"
            accept="image/*"
            disabled={isBusy || isReadingImage}
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
