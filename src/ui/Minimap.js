export class Minimap {
  constructor(track) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 220;
    this.canvas.height = 220;
    this.canvas.className = "minimap-canvas";
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");

    this.trackPoints = [];
    this.bounds = null;
    this.setTrack(track);
  }

  setTrack(track) {
    this.trackPoints = track.centerline.map((p) => ({ x: p.x, z: p.z }));
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of this.trackPoints) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  worldToMap(x, z) {
    const pad = 16;
    const w = this.canvas.width - pad * 2;
    const h = this.canvas.height - pad * 2;
    const nx = (x - this.bounds.minX) / Math.max(1, this.bounds.maxX - this.bounds.minX);
    const nz = (z - this.bounds.minZ) / Math.max(1, this.bounds.maxZ - this.bounds.minZ);
    return {
      x: pad + nx * w,
      y: pad + nz * h
    };
  }

  drawDot(x, y, r, color) {
    this.ctx.beginPath();
    this.ctx.fillStyle = color;
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }

  update(playerPos, aiPos) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = "rgba(8, 16, 31, 0.78)";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.strokeStyle = "#94f3ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < this.trackPoints.length; i += 1) {
      const p = this.worldToMap(this.trackPoints[i].x, this.trackPoints[i].z);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();

    const pPlayer = this.worldToMap(playerPos.x, playerPos.z);
    const pAI = this.worldToMap(aiPos.x, aiPos.z);
    this.drawDot(pAI.x, pAI.y, 4, "#ff5aa0");
    this.drawDot(pPlayer.x, pPlayer.y, 5, "#5df7ff");
  }
}
