/* Anthony ASI identity: the user's OWN image (no character lineup, no face logo).
   Floating dock removed 2026-12-23 per Anthony. Upload logic kept:
   window.AsiProfileImage.upload() opens the picker; stored image is
   resized client-side in localStorage and broadcast via asi-profile-image. */
(function () {
  var KEY = "asi_profile_image_v1";
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function upload() {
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
        URL.revokeObjectURL(url);
        window.dispatchEvent(new CustomEvent("asi-profile-image"));
      };
      image.src = url;
    });
    input.click();
  }
  window.AsiProfileImage = { get: get, upload: upload };
  document.querySelectorAll("[data-asi-profile-upload]").forEach(function (el) {
    el.addEventListener("click", upload);
  });
})();
