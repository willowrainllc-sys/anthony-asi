// Anthony ASI share helper (restored): exposes a safe share action.
window.AnthonyASIShare=function(){var d={title:document.title,url:location.href};if(navigator.share)return navigator.share(d).catch(function(){});if(navigator.clipboard)return navigator.clipboard.writeText(d.url);};
