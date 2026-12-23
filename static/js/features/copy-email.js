import { showToast } from "./toast.js?v=1.4.3";

function fallbackCopyText(document, text) {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "0";
  textArea.style.left = "0";

  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  let copied = false;

  try {
    copied = document.execCommand("copy");
  } catch (error) {
    copied = false;
  }

  document.body.removeChild(textArea);
  return copied;
}

// The result shows on the button the user is looking at, not only in a toast far below.
function flagCopy(button, state) {
  const view = button.ownerDocument.defaultView;
  button.dataset.copyState = state;
  view.clearTimeout(button.copyTimerId);
  button.copyTimerId = view.setTimeout(() => {
    delete button.dataset.copyState;
  }, 1400);
}

async function copyEmail(document, navigatorImpl, email, button) {
  const finish = (copied) => {
    showToast(document, copied ? "邮箱已复制" : "复制失败，请手动选择邮箱", copied ? "ok" : "error");
    flagCopy(button, copied ? "done" : "failed");
  };

  try {
    if (navigatorImpl.clipboard?.writeText) {
      await navigatorImpl.clipboard.writeText(email);
      finish(true);
      return;
    }

    finish(fallbackCopyText(document, email));
  } catch (error) {
    finish(fallbackCopyText(document, email));
  }
}

export function setupCopyEmail(windowObj, document, navigatorImpl) {
  document.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", () => copyEmail(document, navigatorImpl, button.dataset.copyEmail, button));
  });
}
