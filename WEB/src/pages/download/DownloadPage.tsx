const GOOGLE_DRIVE_APK_URL =
  'https://drive.google.com/drive/folders/1uNTN9L3_wnIpFyFEk-pEb4Avl4H7owzX?usp=sharing';

/** Normalize VITE_APK_URL — fixes Vercel values pasted as "VITE_APK_URL=https://..." */
function resolveApkUrl(raw: string | undefined): string {
  if (!raw?.trim()) return GOOGLE_DRIVE_APK_URL;

  let value = raw.trim();

  // Common mistake: pasting "VITE_APK_URL=https://..." as the env value
  if (/^VITE_APK_URL=/i.test(value)) {
    value = value.replace(/^VITE_APK_URL=/i, '').trim();
  }

  // Extract first https URL if extra text was included
  const urlMatch = value.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) return urlMatch[0];

  // Valid absolute URL
  if (/^https?:\/\//i.test(value)) return value;

  // Relative path (hosted APK on same site)
  if (value.startsWith('/')) return value;

  return GOOGLE_DRIVE_APK_URL;
}

const APK_URL = resolveApkUrl(import.meta.env.VITE_APK_URL);
const isExternalDownload = /^https?:\/\//i.test(APK_URL);

const primaryLinkClass =
  'inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-base font-medium text-white shadow-sm shadow-blue-500/20 transition-all hover:bg-blue-700';

export default function DownloadPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-tr from-slate-100 via-[#eef2f6] to-blue-50/30">
      <header className="border-b border-slate-200/80 bg-white px-4 py-4">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <img src="/images/logo.png" alt="GoTrike" className="h-10 w-10 rounded-full bg-white p-0.5" />
          <span className="text-sm font-bold text-[#0d2344]">GoTrike</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50">
          <div className="flex flex-col items-center text-center">
            <img
              src="/images/logo.png"
              alt="GoTrike"
              className="h-24 w-24 rounded-full bg-white p-2 ring-1 ring-slate-200"
            />
            <h1 className="mt-6 text-2xl font-bold text-[#0d2344]">Download GoTrike</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Get the Android app for passengers and drivers. Install the APK on your phone to
              book rides or drive with GoTrike.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <a
              href={APK_URL}
              {...(isExternalDownload
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
              className={primaryLinkClass}
            >
              {isExternalDownload ? 'Download from Google Drive' : 'Download APK (Android)'}
            </a>
            {isExternalDownload && (
              <p className="text-center text-xs text-slate-500">
                Opens our Google Drive folder with the latest GoTrike APK.
              </p>
            )}
          </div>

          <div className="mt-8 rounded-xl border border-slate-100 bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              How to install
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-slate-600">
              {isExternalDownload ? (
                <>
                  <li>Tap the button above to open Google Drive.</li>
                  <li>Select the GoTrike APK file in the folder.</li>
                  <li>Download the APK to your Android device.</li>
                  <li>Open the downloaded file and allow installs if prompted.</li>
                  <li>Follow the on-screen steps to install GoTrike.</li>
                </>
              ) : (
                <>
                  <li>Download the APK file on your Android device.</li>
                  <li>Open the file when the download finishes.</li>
                  <li>If prompted, allow installs from your browser or file manager.</li>
                  <li>Follow the on-screen steps to install GoTrike.</li>
                </>
              )}
            </ol>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Android only. iOS is not available via APK.
          </p>
        </div>
      </main>
    </div>
  );
}
