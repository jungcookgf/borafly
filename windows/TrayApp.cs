// The tray icon and its right-click menu.
using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Borafly
{
    sealed class TrayApp : ApplicationContext
    {
        readonly NotifyIcon tray;
        readonly BoraPanel panel;
        readonly ToolStripMenuItem webSize, phoneSize, withWindows;
        const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

        public static Icon AppIcon(Size size)
        {
            using var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Borafly.ico")!;
            return new Icon(s, size);
        }

        public TrayApp(bool showNow)
        {
            panel = new BoraPanel();
            _ = panel.Handle; // so a second launch can reach it even before it was first opened

            var menu = new ContextMenuStrip();
            menu.Items.Add("Open Borafly", null, (_, _) => panel.ShowNearTray());
            menu.Items.Add("Reload", null, (_, _) => panel.Reload());
            menu.Items.Add("Open in browser", null, (_, _) => BoraPanel.OpenExternal(Program.Site));
            menu.Items.Add(new ToolStripSeparator());
            webSize = new ToolStripMenuItem("Web size", null, (_, _) => SetSize(false));
            phoneSize = new ToolStripMenuItem("Phone size", null, (_, _) => SetSize(true));
            menu.Items.Add(webSize);
            menu.Items.Add(phoneSize);
            menu.Items.Add(new ToolStripSeparator());
            withWindows = new ToolStripMenuItem("Start with Windows", null, (_, _) => ToggleStartup()) { Checked = StartsWithWindows() };
            menu.Items.Add(withWindows);
            menu.Items.Add("Quit Borafly", null, (_, _) => Quit());
            UpdateSizeChecks();

            tray = new NotifyIcon
            {
                Icon = AppIcon(SystemInformation.SmallIconSize),
                Text = "Borafly",
                ContextMenuStrip = menu,
                Visible = true,
            };
            tray.MouseClick += (_, e) =>
            {
                if (e.Button == MouseButtons.Left) panel.Toggle();
            };

            if (showNow)
            {
                panel.ShowNearTray();
                if (Settings.FirstRun)
                {
                    tray.ShowBalloonTip(6000, "Borafly is in your tray 📁",
                        "Click the pink folder next to the clock to open it. If you don't see it, click ^ and drag it to the taskbar.",
                        ToolTipIcon.None);
                    Settings.FirstRun = false;
                }
            }
        }

        public void ShowFromOtherLaunch() => panel.BeginInvoke(new Action(() => panel.ShowNearTray()));

        void SetSize(bool phone)
        {
            Settings.PhoneSize = phone;
            UpdateSizeChecks();
            panel.ApplySize();
            panel.ShowNearTray();
        }

        void UpdateSizeChecks()
        {
            webSize.Checked = !Settings.PhoneSize;
            phoneSize.Checked = Settings.PhoneSize;
        }

        static bool StartsWithWindows()
        {
            using var k = Registry.CurrentUser.OpenSubKey(RunKey);
            return k?.GetValue("Borafly") != null;
        }

        void ToggleStartup()
        {
            using var k = Registry.CurrentUser.CreateSubKey(RunKey);
            if (StartsWithWindows()) k.DeleteValue("Borafly", false);
            else k.SetValue("Borafly", $"\"{Environment.ProcessPath}\" --startup");
            withWindows.Checked = StartsWithWindows();
        }

        void Quit()
        {
            tray.Visible = false;
            tray.Dispose();
            panel.Close();
            ExitThread();
        }
    }

    /// <summary>Tiny settings file in %LOCALAPPDATA%\Borafly.</summary>
    static class Settings
    {
        public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Borafly");
        static string FilePath(string name) => Path.Combine(Dir, name);

        static bool Flag(string name) => File.Exists(FilePath(name));
        static void SetFlag(string name, bool on)
        {
            Directory.CreateDirectory(Dir);
            if (on) File.WriteAllText(FilePath(name), "1");
            else if (File.Exists(FilePath(name))) File.Delete(FilePath(name));
        }

        public static bool PhoneSize { get => Flag("phone-size"); set => SetFlag("phone-size", value); }
        public static bool FirstRun { get => !Flag("welcomed"); set => SetFlag("welcomed", !value); }
    }
}
