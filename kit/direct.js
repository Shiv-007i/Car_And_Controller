// A straight line between phone and game (WebRTC). The server only introduces them.
// If it cannot be made, everything keeps flowing through the server instead.
const FIND_ME = [{ urls: 'stun:stun.cloudflare.com:3478' }]; // tells a device its own outside address

export class Direct {
  #pc; #channel; #steps = Promise.resolve(); #early = [];

  /** The game offers, the phone answers. signal(data): pass data to the other side through the server. */
  constructor({ id, offers, signal, message, change }) {
    Object.assign(this, { id, offers, signal, message, change });
    const pc = this.#pc = new RTCPeerConnection({ iceServers: FIND_ME });
    pc.onicecandidate = (e) => { if (e.candidate) signal({ id, candidate: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.close(); };
    if (!offers) { pc.ondatachannel = (e) => this.#use(e.channel); return; }
    // Like throwing notes: no waiting for a lost one, the next says everything again.
    this.#use(pc.createDataChannel('pad', { ordered: false, maxRetransmits: 0 }));
    this.#then(async () => { await pc.setLocalDescription(); signal({ id, sdp: pc.localDescription.toJSON() }); });
  }
  static possible = typeof RTCPeerConnection !== 'undefined';

  #then(step) { this.#steps = this.#steps.then(step).catch((e) => { console.warn('Direct link:', e.message); this.close(); }); }
  #use(channel) {
    this.#channel = channel;
    channel.onopen = () => this.change(true);
    channel.onclose = () => this.close();
    channel.onmessage = (e) => { try { this.message(JSON.parse(e.data)); } catch { /* not ours */ } };
  }

  get open() { return this.#channel?.readyState === 'open'; }
  get waiting() { return this.#channel?.bufferedAmount ?? 0; }
  send(msg) { this.#channel.send(JSON.stringify(msg)); }

  hear({ sdp, candidate }) {
    if (this.closed || (this.offers && sdp?.type === 'offer')) return;
    this.#then(async () => {
      if (sdp) {
        await this.#pc.setRemoteDescription(sdp);
        for (const c of this.#early.splice(0)) await this.#pc.addIceCandidate(c);
        if (sdp.type === 'offer') { await this.#pc.setLocalDescription(); this.signal({ id: this.id, sdp: this.#pc.localDescription.toJSON() }); }
      } else if (candidate) { if (this.#pc.remoteDescription) await this.#pc.addIceCandidate(candidate); else if (this.#early.length < 40) this.#early.push(candidate); }
    });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.#pc.close();
    this.change(false);
  }
}
