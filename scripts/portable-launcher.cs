using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Windows.Forms;

static class DouxuLauncher {
 [STAThread]
 static void Main() {
  string home=AppDomain.CurrentDomain.BaseDirectory;
  string node=Path.Combine(home,"runtime","node.exe");
  string script=Path.Combine(home,"app","scripts","portable.mjs");
  bool stop=Path.GetFileNameWithoutExtension(Application.ExecutablePath).StartsWith("停止",StringComparison.Ordinal);
  try {
   if(!File.Exists(node)||!File.Exists(script))throw new Exception("请先把压缩包完整解压到一个文件夹，再打开启动程序。不要在压缩包预览窗口中运行。");
   var info=new ProcessStartInfo(node,"\""+script+"\" "+(stop?"stop":"start"));
   info.WorkingDirectory=home;info.UseShellExecute=false;info.CreateNoWindow=true;
   info.RedirectStandardOutput=true;info.RedirectStandardError=true;
   info.EnvironmentVariables.Remove("NODE_OPTIONS");info.EnvironmentVariables.Remove("NODE_PATH");
   info.StandardOutputEncoding=Encoding.UTF8;info.StandardErrorEncoding=Encoding.UTF8;
   info.EnvironmentVariables["TEMP"]=Path.Combine(home,"app",".cache","tmp");
   info.EnvironmentVariables["TMP"]=info.EnvironmentVariables["TEMP"];
   Directory.CreateDirectory(info.EnvironmentVariables["TEMP"]);
   using(var process=Process.Start(info)) {
    string output=process.StandardOutput.ReadToEnd(),error=process.StandardError.ReadToEnd();process.WaitForExit();
    if(process.ExitCode!=0)throw new Exception(error.Length>0?error:output);
    if(stop&&Environment.GetEnvironmentVariable("DOUXU_NO_BROWSER")!="1")MessageBox.Show(output.Trim(),"豆序",MessageBoxButtons.OK,MessageBoxIcon.Information);
   }
  } catch(Exception error) { Environment.ExitCode=1;if(Environment.GetEnvironmentVariable("DOUXU_NO_BROWSER")=="1")Console.Error.WriteLine(error.Message);else MessageBox.Show(error.Message,"豆序启动提示",MessageBoxButtons.OK,MessageBoxIcon.Warning); }
 }
}
