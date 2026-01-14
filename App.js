import React, { useRef, useEffect } from "react";
import io from "socket.io-client";

const socket = io("http://localhost:5000");

export default function App() {
  const videoRef = useRef();
  const canvasRef = useRef();
  let pc = new RTCPeerConnection();

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        videoRef.current.srcObject = stream;
        stream.getTracks().forEach(track => pc.addTrack(track, stream));
      });

    socket.emit("join-room", "room1");

    socket.on("user-joined", async id => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("signal", { to: id, signal: offer });
    });

    socket.on("signal", async data => {
      if (data.signal.type === "offer") {
        await pc.setRemoteDescription(data.signal);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("signal", { to: data.from, signal: answer });
      } else {
        await pc.setRemoteDescription(data.signal);
      }
    });

    pc.ontrack = e => {
      document.getElementById("remote").srcObject = e.streams[0];
    };
  }, []);

  // Whiteboard
  const draw = e => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.fillRect(e.clientX, e.clientY, 4, 4);
    socket.emit("whiteboard", { x: e.clientX, y: e.clientY, room: "room1" });
  };

  socket.on("whiteboard", data => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.fillRect(data.x, data.y, 4, 4);
  });

  return (
    <div>
      <h2>CollabMeet</h2>
      <video ref={videoRef} autoPlay muted width="200" />
      <video id="remote" autoPlay width="200" />
      <canvas ref={canvasRef} width="400" height="300" 
        onMouseMove={e => e.buttons === 1 && draw(e)} 
        style={{border:"1px solid"}} />
    </div>
  );
}
