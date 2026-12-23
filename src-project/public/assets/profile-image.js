/* Anthony ASI identity: the user's OWN image (no character lineup, no face logo).
   Floating hyper-real glass dock: profile image upload + connectors.
   Image is resized client-side and kept in localStorage on this device. */
(function () {
  var KEY = "asi_profile_image_v1";
  var css = document.createElement("style");
  css.textContent = [
    ".asi-dock{position:fixed;right:max(.65rem,env(safe-area-inset-right));top:50%;transform:translateY(-50%);z-index:9998;display:flex;flex-direction:column;gap:.55rem}",
    ".asi-orb{position:relative;width:46px;height:46px;border-radius:999px;border:1px solid rgba(120,140,170,.35);cursor:pointer;display:grid;place-items:center;color:#1c2733;text-decoration:none;overflow:hidden;background:radial-gradient(120% 120% at 28% 18%,rgba(255,255,255,.85),rgba(255,255,255,.28) 42%,rgba(90,120,160,.18)),rgba(240,245,252,.72);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 -10px 18px rgba(60,90,130,.22),0 14px 30px -12px rgba(20,40,70,.5);backdrop-filter:blur(14px) saturate(1.35);-webkit-backdrop-filter:blur(14px) saturate(1.35);transition:transform .22s cubic-bezier(.2,.9,.25,1.4),box-shadow .22s;font:700 10px system-ui}",
    ".asi-orb:hover{transform:translateX(-3px) scale(1.07);box-shadow:inset 0 1px 0 #fff,inset 0 -10px 18px rgba(60,90,130,.16),0 18px 36px -12px rgba(20,40,70,.55),0 0 22px -6px rgba(83,163,255,.75)}",
    ".asi-orb img{width:100%;height:100%;object-fit:cover;display:block}",
    ".asi-orb svg{width:21px;height:21px}",
    ".asi-orb .asi-shine{position:absolute;inset:6% 14% auto 14%;height:36%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.65),rgba(255,255,255,0));filter:blur(2px);pointer-events:none}",
    "@media(max-width:640px){.asi-dock{top:auto;bottom:max(6.2rem,env(safe-area-inset-bottom));transform:none}}",
    "@media(prefers-reduced-motion:reduce){.asi-orb{transition:none}}"
  ].join("");
  document.head.appendChild(css);
  var dock = document.createElement("nav");
  dock.className = "asi-dock"; dock.setAttribute("aria-label", "Profile and connectors");
  var profile = document.createElement("button");
  profile.type = "button"; profile.className = "asi-orb";
  profile.title = "Your profile image — tap to upload your own photo";
  profile.setAttribute("aria-label", "Upload your own profile image");
  var connectors = document.createElement("a");
  connectors.className = "asi-orb"; connectors.href = "/connectors";
  connectors.title = "Connectors"; connectors.setAttribute("aria-label", "Connectors");
  connectors.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="8" r="2.4"/><circle cx="10" cy="18" r="2.4"/><path d="M8.2 7.2 15.8 7.8M7.4 8.2l1.6 7.4M16.4 10.2l-4.2 5.8"/></svg><span class="asi-shine"></span>';
  function render() {
    var img = null; try { img = localStorage.getItem(KEY); } catch (e) {}
    profile.innerHTML = img
      ? '<img alt="Your profile image" src="' + img + '"><span class="asi-shine"></span>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5"/></svg><span class="asi-shine"></span>';
  }
  profile.addEventListener("click", function () {
    var input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    input.addEventListener("change", function () {
      var file = input.files && input.files[0]; if (!file) return;
      var url = URL.createObjectURL(file); var image = new Image();
      image.onload = function () {
        var size = 256, canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        var ctx = canvas.getContext("2d"), side = Math.min(image.width, image.height);
        ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
        try { localStorage.setItem(KEY, canvas.toDataURL("image/jpeg", 0.85)); } catch (e) {}
        URL.revokeObjectURL(url); render();
        window.dispatchEvent(new CustomEvent("asi-profile-image"));
      };
      image.src = url;
    });
    input.click();
  });
  dock.appendChild(profile); dock.appendChild(connectors);
  function mount() { document.body.appendChild(dock); render(); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
