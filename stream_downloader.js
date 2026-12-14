const video = document.getElementById('video');

// Start recording
const stream = video.captureStream(); // Firefox may need mozCaptureStream()
const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
const chunks = [];

recorder.ondataavailable = (e) => chunks.push(e.data);
recorder.onstop = () => {
  const blob = new Blob(chunks, { type: 'video/webm' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'captured.webm';
  a.click();
};

recorder.start();

// Stop when download is needed
// recorder.stop();
