package com.animetracker.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/**
 * The window of Windows Explorer for choosing a folder. The app opens it, because a page would only learn
 * the name of the chosen folder and not its path. It runs in a process of its own: whatever Explorer loads
 * into that window cannot harm the app.
 */
@Component
public class FolderDialog {

    private static final Logger log = LoggerFactory.getLogger(FolderDialog.class);

    /** For the PowerShell that every Windows has. "~" stands for a double quote, which would end the command. */
    private static final String SCRIPT = """
            $ErrorActionPreference = 'Stop'
            Add-Type -IgnoreWarnings -TypeDefinition ('
            using System;
            using System.Runtime.InteropServices;

            public static class FolderWindow {
                [ComImport, Guid(~DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7~)]
                class FileOpenDialog { }

                // These interfaces are tables: methods that are not used only keep their place
                [ComImport, Guid(~42F85136-DB7E-439C-85F1-E4075D135FC8~), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
                interface IFileDialog {
                    [PreserveSig] int Show(IntPtr owner);
                    void SetFileTypes(); void SetFileTypeIndex(); void GetFileTypeIndex(); void Advise(); void Unadvise();
                    void SetOptions(uint options);
                    uint GetOptions();
                    void SetDefaultFolder();
                    void SetFolder(IShellItem folder);
                    IShellItem GetFolder();
                    void GetCurrentSelection(); void SetFileName(); void GetFileName();
                    void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
                    void SetOkButtonLabel(); void SetFileNameLabel();
                    IShellItem GetResult();
                }

                [ComImport, Guid(~43826D1E-E718-42EE-BC55-A1E261C37BFE~), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
                interface IShellItem {
                    void BindToHandler(); void GetParent();
                    [return: MarshalAs(UnmanagedType.LPWStr)] string GetDisplayName(uint kind);
                }

                [DllImport(~shell32~, CharSet = CharSet.Unicode, PreserveSig = false)]
                static extern IShellItem SHCreateItemFromParsingName(string path, IntPtr context, [MarshalAs(UnmanagedType.LPStruct)] Guid type);

                [DllImport(~user32~, CharSet = CharSet.Unicode)]
                static extern IntPtr CreateWindowEx(int extra, string type, string title, int style, int x, int y, int width, int height,
                    IntPtr parent, IntPtr menu, IntPtr app, IntPtr data);

                [DllImport(~user32~)]
                static extern bool SetProcessDPIAware();

                public static string Choose(string start, bool show) {
                    SetProcessDPIAware();   // sharp letters on a scaled screen
                    IFileDialog window = (IFileDialog) new FileOpenDialog();
                    window.SetOptions(window.GetOptions() | 0x20 | 0x40);   // folders instead of files, and only real ones
                    window.SetTitle(~Export folder~);
                    if (!string.IsNullOrEmpty(start)) window.SetFolder(SHCreateItemFromParsingName(start, IntPtr.Zero, typeof(IShellItem).GUID));
                    if (show) {
                        // Belongs to an invisible window that is always on top. Otherwise it could open behind the browser
                        IntPtr owner = CreateWindowEx(8, ~Static~, ~~, 0, 0, 0, 0, 0, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
                        int answer = window.Show(owner);
                        if (answer == unchecked((int) 0x800704C7)) return ~~;   // cancelled
                        Marshal.ThrowExceptionForHR(answer);
                    }
                    return (show ? window.GetResult() : window.GetFolder()).GetDisplayName(0x80058000);
                }
            }' -replace '~', [char] 34)
            $path = [Text.Encoding]::UTF8.GetBytes([FolderWindow]::Choose($env:MYSHELF_FOLDER, $SHOW))
            $out = [Console]::OpenStandardOutput()
            $out.Write($path, 0, $path.Length)
            """;

    private final List<String> command;
    private Process open;

    public FolderDialog() { this(explorer(true)); }

    FolderDialog(List<String> command) { this.command = command; }

    /** Without showing the window it answers with the folder it would start in. */
    static List<String> explorer(boolean show) {
        return List.of("powershell.exe", "-NoProfile", "-STA", "-Command", SCRIPT.replace("$SHOW", show ? "$true" : "$false"));
    }

    /** Starts at the typed path and waits until the window is closed. Empty if nothing was chosen. */
    public String choose(String typed) {
        Process window = null;
        String problem;
        try {
            ProcessBuilder explorer = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.INHERIT);
            explorer.environment().put("MYSHELF_FOLDER", nearest(typed));
            synchronized (this) {
                close();   // whoever clicks again has lost the window, and the new one opens in front
                open = window = explorer.start();
            }
            window.getOutputStream().close();
            String answer = new String(window.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (window.waitFor() == 0) return answer.substring(answer.lastIndexOf('\n') + 1);
            problem = answer;
        } catch (IOException e) {
            problem = e.toString();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "";
        }
        synchronized (this) {
            if (open != window) return "";   // closed by another click or by Exit
        }
        log.warn("The folder window did not open: {}", problem);
        throw new IllegalArgumentException("Explorer did not open. Paste the path instead");
    }

    /** Before the server stops, because it waits for running requests. */
    @EventListener(ContextClosedEvent.class)
    synchronized void close() {
        if (open != null) open.destroy();
        open = null;
    }

    /** The typed folder, or the part of its path that exists. */
    private static String nearest(String typed) {
        try {
            for (Path folder = ExportFolder.parse(typed); folder != null; folder = folder.getParent()) {
                if (Files.isDirectory(folder)) return folder.toString();
            }
        } catch (IllegalArgumentException e) { /* nothing useful is typed yet */ }
        return "";
    }
}
