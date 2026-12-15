// Borafly for Windows: lives in the tray (the icons next to the clock), like the Mac menu bar app.
// Click the folder → the Borafly website opens in a panel. Right-click → Reload, sizes, start with Windows, Quit.
using System;
using System.Threading;
using System.Windows.Forms;

namespace Borafly
{
    static class Program
    {
        public const string Site = "https://jungcookgf.github.io/borafly/";
        const string ShowSignal = "Borafly.ShowPanel.v1";

        [STAThread]
        static void Main(string[] args)
        {
            // only one Borafly at a time: opening it again just shows the panel
            using var signal = new EventWaitHandle(false, EventResetMode.AutoReset, ShowSignal, out bool first);
            if (!first)
            {
                signal.Set();
                return;
            }

            Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool startup = Array.IndexOf(args, "--startup") >= 0; // started with Windows: stay quiet in the tray
            var app = new TrayApp(showNow: !startup);

            // a second launch sets the signal: show the panel
            var waiter = new Thread(() =>
            {
                while (signal.WaitOne())
                    app.ShowFromOtherLaunch();
            }) { IsBackground = true };
            waiter.Start();

            Application.Run(app);
        }
    }
}
