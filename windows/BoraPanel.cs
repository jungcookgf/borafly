// The panel that drops up from the tray with the live Borafly website inside (Microsoft Edge WebView2).
// Same behaviour as the Mac menu bar app: Google sign-in opens in a small window, other links open in
// your browser, and it hides when you click somewhere else.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Borafly
{
    sealed class BoraPanel : Form
    {
        static readonly Color Cream = Color.FromArgb(0xFF, 0xFD, 0xF6);
        static readonly Color Ink = Color.FromArgb(0x17, 0x17, 0x1C);
        readonly WebView2 view;
        CoreWebView2Environment? env;
        Task? init;
        int popupsOpen;
        DateTime hiddenAt = DateTime.MinValue;

        public BoraPanel()
        {
            Text = "Borafly";
            Icon = TrayApp.AppIcon(new Size(32, 32));
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            BackColor = Ink; // shows as a thin dark border around the page
            Padding = new Padding(1);
            view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Cream };
            Controls.Add(view);
        }

        // soft shadow + rounded corners (Windows 11)
        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ClassStyle |= 0x00020000; // CS_DROPSHADOW
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            int round = 2; // DWMWCP_ROUND
            DwmSetWindowAttribute(Handle, 33, ref round, sizeof(int));
        }

        // ---------- showing and hiding ----------

        public void Toggle()
        {
            if (Visible) HidePanel();
            // a click on the tray icon first hides the panel (it lost focus): don't open it again right away
            else if ((DateTime.Now - hiddenAt).TotalMilliseconds > 350) ShowNearTray();
        }

        public void ShowNearTray()
        {
            ApplySize();
            var cursor = Cursor.Position;
            var wa = Screen.FromPoint(cursor).WorkingArea;
            int m = Px(8);
            int x = Math.Clamp(cursor.X - Width / 2, wa.Left + m, wa.Right - Width - m);
            int y = Math.Clamp(cursor.Y - Height - Px(12), wa.Top + m, wa.Bottom - Height - m);
            Location = new Point(x, y);
            Show();
            Activate();
            init ??= InitWebView();
        }

        void HidePanel()
        {
            hiddenAt = DateTime.Now;
            Hide();
        }

        public void ApplySize()
        {
            var wa = Screen.FromPoint(Cursor.Position).WorkingArea;
            int m = Px(16);
            var size = Settings.PhoneSize ? new Size(Px(430), Px(780)) : new Size(Px(1040), Px(760));
            Size = new Size(Math.Min(size.Width, wa.Width - m), Math.Min(size.Height, wa.Height - m));
            ApplyZoom();
        }

        void ApplyZoom()
        {
            // like the Mac app: the website layout, a bit smaller, so it fits in a panel
            if (view.CoreWebView2 != null) view.ZoomFactor = Settings.PhoneSize ? 1.0 : 0.85;
        }

        int Px(int px) => (int)Math.Round(px * DeviceDpi / 96.0);

        protected override void OnDeactivate(EventArgs e)
        {
            base.OnDeactivate(e);
            // hide when you click on another app, but not for our own windows
            // (Google sign-in, file picker, alerts all belong to this panel)
            var t = new System.Windows.Forms.Timer { Interval = 200 };
            t.Tick += (_, _) =>
            {
                t.Stop();
                t.Dispose();
                if (!Visible || popupsOpen > 0 || ContainsFocus) return;
                IntPtr fg = GetForegroundWindow();
                if (fg == IntPtr.Zero || fg == Handle || GetAncestor(fg, 3 /* GA_ROOTOWNER */) == Handle) return;
                GetWindowThreadProcessId(fg, out uint pid);
                if (pid == (uint)Environment.ProcessId) return;
                HidePanel();
            };
            t.Start();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            // the close button / Alt+F4 only hides it; Quit is in the tray menu
            if (e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                HidePanel();
                return;
            }
            base.OnFormClosing(e);
        }

        // ---------- the website ----------

        public void Reload()
        {
            if (view.CoreWebView2 != null) view.CoreWebView2.Navigate(Program.Site);
            ShowNearTray();
        }

        async Task InitWebView()
        {
            try
            {
                env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Settings.Dir, "WebView2"));
                await view.EnsureCoreWebView2Async(env);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowRuntimeMissing();
                return;
            }

            var core = view.CoreWebView2;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.NewWindowRequested += OnNewWindow;
            core.NavigationStarting += (_, e) =>
            {
                if (IsOurs(e.Uri)) return;
                e.Cancel = true;
                OpenExternal(e.Uri);
            };
            core.NavigationCompleted += (_, e) =>
            {
                ApplyZoom();
                SelfTest.Report(core, e.IsSuccess);
            };
            core.PermissionRequested += (_, e) =>
            {
                if (e.PermissionKind is CoreWebView2PermissionKind.Notifications or CoreWebView2PermissionKind.ClipboardRead)
                    e.State = CoreWebView2PermissionState.Allow;
            };
            core.Navigate(Program.Site);
        }

        static bool IsOurs(string uri)
        {
            if (!Uri.TryCreate(uri, UriKind.Absolute, out var u)) return true;
            if (u.Scheme is "about" or "data" or "blob") return true;
            return u.Host == new Uri(Program.Site).Host;
        }

        static bool IsGoogleSignIn(string uri)
        {
            if (string.IsNullOrEmpty(uri) || uri == "about:blank") return true;
            return Uri.TryCreate(uri, UriKind.Absolute, out var u) && (u.Host == "accounts.google.com" || u.Host.EndsWith(".google.com"));
        }

        // Google sign-in opens a small window that can talk back to Borafly; every other link opens in your browser
        async void OnNewWindow(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            if (!IsGoogleSignIn(e.Uri))
            {
                e.Handled = true;
                OpenExternal(e.Uri);
                return;
            }
            var deferral = e.GetDeferral();
            var pop = new SignInWindow();
            popupsOpen++;
            pop.FormClosed += (_, _) =>
            {
                popupsOpen--;
                if (Visible) Activate();
            };
            var f = e.WindowFeatures;
            int w = f.HasSize ? (int)f.Width : 500, h = f.HasSize ? (int)f.Height : 640;
            pop.ClientSize = new Size(Px(Math.Max(w, 420)), Px(Math.Max(h, 560)));
            pop.Location = new Point(Left + (Width - pop.Width) / 2, Top + (Height - pop.Height) / 2);
            pop.Show(this);
            try
            {
                await pop.View.EnsureCoreWebView2Async(env);
                pop.View.CoreWebView2.WindowCloseRequested += (_, _) => pop.Close();
                pop.View.CoreWebView2.DocumentTitleChanged += (_, _) => pop.Text = pop.View.CoreWebView2.DocumentTitle;
                e.NewWindow = pop.View.CoreWebView2;
                e.Handled = true;
            }
            finally
            {
                deferral.Complete();
            }
        }

        public static void OpenExternal(string uri)
        {
            try
            {
                Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
            }
            catch
            {
                /* nothing to open it with */
            }
        }

        void ShowRuntimeMissing()
        {
            Controls.Clear();
            BackColor = Cream;
            var box = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, Padding = new Padding(Px(28)) };
            box.Controls.Add(new Label
            {
                AutoSize = true,
                MaximumSize = new Size(Width - Px(60), 0),
                Font = new Font("Segoe UI", 12),
                Text = "Borafly needs Microsoft Edge WebView2 (it's free and comes with most Windows 10/11 PCs).\n\nInstall it, then open Borafly again.",
            });
            var btn = new Button { Text = "Download WebView2", AutoSize = true, Font = new Font("Segoe UI", 11) };
            btn.Click += (_, _) => OpenExternal("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
            box.Controls.Add(btn);
            var web = new LinkLabel { Text = "Or use Borafly in your browser", AutoSize = true, Font = new Font("Segoe UI", 11) };
            web.LinkClicked += (_, _) => OpenExternal(Program.Site);
            box.Controls.Add(web);
            Controls.Add(box);
        }

        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    }

    /// <summary>The small window for "Sign in with Google".</summary>
    sealed class SignInWindow : Form
    {
        public readonly WebView2 View = new() { Dock = DockStyle.Fill };

        public SignInWindow()
        {
            Text = "Sign in with Google";
            Icon = TrayApp.AppIcon(new Size(32, 32));
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            ShowInTaskbar = false;
            MinimizeBox = false;
            MaximizeBox = false;
            Controls.Add(View);
        }
    }

    /// <summary>For the automatic check on GitHub: run with --selftest file.txt to write what the page shows.</summary>
    static class SelfTest
    {
        static string? Path => Array.IndexOf(Environment.GetCommandLineArgs(), "--selftest") is int i and >= 0 && i + 1 < Environment.GetCommandLineArgs().Length
            ? Environment.GetCommandLineArgs()[i + 1]
            : null;

        public static async void Report(CoreWebView2 core, bool ok)
        {
            if (Path == null) return;
            await Task.Delay(5000); // let the app draw
            string text = await core.ExecuteScriptAsync("document.title + ' | ' + (document.body ? document.body.innerText.slice(0, 200) : '')");
            File.WriteAllText(Path, $"loaded={ok}\nurl={core.Source}\nwebview={core.Environment.BrowserVersionString}\n{text}\n");
        }
    }
}
