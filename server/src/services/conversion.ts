import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { promisify } from 'util';
import { config } from '../config';

const execFileAsync = promisify(execFile);

function getLibreOfficeCandidates(): string[] {
  const candidates: string[] = [];
  if (config.LIBREOFFICE_PATH) {
    candidates.push(config.LIBREOFFICE_PATH);
  }
  candidates.push('soffice', 'libreoffice');

  if (process.platform === 'win32') {
    const standardPaths = [
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    ];
    for (const p of standardPaths) {
      if (fs.existsSync(p)) candidates.push(p);
    }
  } else if (process.platform === 'darwin') {
    const macPath = '/Applications/LibreOffice.app/Contents/MacOS/soffice';
    if (fs.existsSync(macPath)) candidates.push(macPath);
  }

  return candidates;
}

export function getConverterStatus(): { libreOffice: boolean; powerPoint: boolean } {
  let libreOffice = false;
  for (const candidate of getLibreOfficeCandidates()) {
    if (path.isAbsolute(candidate) && fs.existsSync(candidate)) {
      libreOffice = true;
      break;
    }
  }

  let powerPoint = false;
  if (process.platform === 'win32') {
    const officePaths = [
      'C:\\Program Files\\Microsoft Office\\root\\Office16\\POWERPNT.EXE',
      'C:\\Program Files (x86)\\Microsoft Office\\root\\Office16\\POWERPNT.EXE',
      'C:\\Program Files\\Microsoft Office\\Office16\\POWERPNT.EXE',
    ];
    powerPoint = officePaths.some((p) => fs.existsSync(p));
  }

  return { libreOffice, powerPoint };
}

async function convertWithLibreOffice(inputPath: string, outputDir: string): Promise<string> {
  const absInput = path.resolve(inputPath);
  const absOutDir = path.resolve(outputDir);
  const args = ['--headless', '--convert-to', 'pdf', '--outdir', absOutDir, absInput];
  const baseName = path.basename(absInput, path.extname(absInput));
  const expectedOut = path.join(absOutDir, `${baseName}.pdf`);

  for (const bin of getLibreOfficeCandidates()) {
    try {
      await execFileAsync(bin, args, { timeout: 120_000 });
      if (fs.existsSync(expectedOut)) return expectedOut;
    } catch {
      // Try next binary candidate
    }
  }
  throw new Error('LibreOffice is not available.');
}

async function convertWithPowerPointCOM(inputPath: string, outputPath: string): Promise<void> {
  const absInput = path.resolve(inputPath);
  const absOutput = path.resolve(outputPath);

  // Note: Do NOT set $ppt.Visible = msoFalse — PowerPoint throws COM error
  // "Hiding the application window is not allowed". Instead pass WithWindow = 0 (msoFalse)
  // to Presentations.Open(), falling back to minimized window if needed.
  const scriptContent = [
    'param([string]$InPath, [string]$OutPath)',
    '$ErrorActionPreference = "Stop"',
    '$wasRunning = $null -ne (Get-Process -Name "POWERPNT" -ErrorAction SilentlyContinue)',
    '$ppt = $null',
    '$pres = $null',
    'try {',
    '  $ppt = New-Object -ComObject PowerPoint.Application',
    '  try {',
    '    $pres = $ppt.Presentations.Open($InPath, -1, 0, 0)',
    '  } catch {',
    '    $pres = $ppt.Presentations.Open($InPath, -1, 0, -1)',
    '  }',
    '  try {',
    '    $pres.ExportAsFixedFormat($OutPath, 2)',
    '  } catch {',
    '    $pres.SaveAs($OutPath, 32)',
    '  }',
    '} finally {',
    '  if ($null -ne $pres) {',
    '    try { $pres.Close() } catch {}',
    '    try { [void][System.Runtime.Interopservices.Marshal]::ReleaseComObject($pres) } catch {}',
    '  }',
    '  if ($null -ne $ppt) {',
    '    if (-not $wasRunning -or $ppt.Presentations.Count -eq 0) {',
    '      try { $ppt.Quit() } catch {}',
    '    }',
    '    try { [void][System.Runtime.Interopservices.Marshal]::ReleaseComObject($ppt) } catch {}',
    '  }',
    '}',
  ].join('\n');

  const scriptPath = path.join(os.tmpdir(), `lc_convert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.ps1`);
  fs.writeFileSync(scriptPath, scriptContent, 'utf8');

  try {
    await execFileAsync(
      'powershell',
      ['-NonInteractive', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-InPath', absInput, '-OutPath', absOutput],
      { timeout: 180_000 }
    );
  } finally {
    fs.unlink(scriptPath, () => {});
  }

  if (!fs.existsSync(absOutput)) {
    throw new Error('PowerPoint conversion finished without creating the PDF output.');
  }
}

async function convertWithPowerPointVBS(inputPath: string, outputPath: string): Promise<void> {
  const absInput = path.resolve(inputPath).replace(/"/g, '""');
  const absOutput = path.resolve(outputPath).replace(/"/g, '""');

  const vbsContent = [
    'On Error Resume Next',
    'Set ppt = CreateObject("PowerPoint.Application")',
    'If Err.Number <> 0 Then WScript.StdErr.WriteLine Err.Description : WScript.Quit 1',
    `Set pres = ppt.Presentations.Open("${absInput}", True, False, False)`,
    'If Err.Number <> 0 Then Err.Clear : Set pres = ppt.Presentations.Open("' + absInput + '", True, False, True)',
    'If Err.Number <> 0 Then WScript.StdErr.WriteLine Err.Description : ppt.Quit : WScript.Quit 1',
    `pres.ExportAsFixedFormat "${absOutput}", 2`,
    'If Err.Number <> 0 Then Err.Clear : pres.SaveAs "' + absOutput + '", 32',
    'exportErr = Err.Number',
    'exportDesc = Err.Description',
    'pres.Close',
    'If ppt.Presentations.Count = 0 Then ppt.Quit',
    'If exportErr <> 0 Then WScript.StdErr.WriteLine exportDesc : WScript.Quit 1',
  ].join('\n');

  const vbsPath = path.join(os.tmpdir(), `lc_convert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.vbs`);
  fs.writeFileSync(vbsPath, vbsContent, 'utf8');

  try {
    await execFileAsync('cscript.exe', ['//NoLogo', vbsPath], { timeout: 180_000 });
  } finally {
    fs.unlink(vbsPath, () => {});
  }

  if (!fs.existsSync(outputPath)) {
    throw new Error('VBScript PowerPoint conversion finished without creating the PDF output.');
  }
}

export async function convertPptxToPdf(inputPath: string, outputDir: string): Promise<string> {
  const absInput = path.resolve(inputPath);
  const absOutDir = path.resolve(outputDir);
  const baseName = path.basename(absInput, path.extname(absInput));
  const outputPath = path.join(absOutDir, `${baseName}.pdf`);

  // 1. LibreOffice (primary, cross-platform)
  try {
    return await convertWithLibreOffice(absInput, absOutDir);
  } catch {
    // Fall through to Windows PowerPoint COM fallback
  }

  // 2. Microsoft PowerPoint COM automation on Windows
  if (process.platform === 'win32') {
    const errors: string[] = [];

    try {
      await convertWithPowerPointCOM(absInput, outputPath);
      return outputPath;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }

    try {
      await convertWithPowerPointVBS(absInput, outputPath);
      return outputPath;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }

    const detail = errors[0] ? ` (${errors[0].split('\n')[0].trim()})` : '';
    throw new Error(
      `Could not convert PPTX to PDF automatically${detail}. ` +
      'Install LibreOffice (https://www.libreoffice.org) or export the deck as a PDF from PowerPoint (File → Export → Create PDF/XPS) and upload the PDF.'
    );
  }

  throw new Error(
    'PPTX to PDF conversion failed. Ensure LibreOffice is installed and accessible as "soffice" or "libreoffice", or upload a PDF instead.'
  );
}
