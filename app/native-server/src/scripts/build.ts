import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const distDir = path.join(__dirname, '..', '..', 'dist');
const workspaceRoot = path.join(__dirname, '..', '..', '..', '..');
const sharedBundleSource = path.join(workspaceRoot, 'packages', 'shared', 'dist', 'index.js');
const sharedBundleDestination = path.join(distDir, 'vendor', 'edge-mcp-shared', 'index.js');
// 清理上次构建
console.log('清理上次构建...');
try {
  fs.rmSync(distDir, { recursive: true, force: true });
} catch (err) {
  // 忽略目录不存在的错误
  console.log(err);
}

// 创建dist目录
fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(path.join(distDir, 'logs'), { recursive: true }); // 创建logs目录
console.log('dist 和 dist/logs 目录已创建/确认存在');

// 编译TypeScript
console.log('编译TypeScript...');
execSync('tsc', { stdio: 'inherit' });

if (!fs.existsSync(sharedBundleSource)) {
  throw new Error('Shared bundle not found. Run the edge-mcp-shared build before Native build.');
}
fs.mkdirSync(path.dirname(sharedBundleDestination), { recursive: true });
fs.copyFileSync(sharedBundleSource, sharedBundleDestination);
console.log(`已内置 shared 运行时: ${sharedBundleDestination}`);

// 复制配置文件
console.log('复制配置文件...');
const configSourcePath = path.join(__dirname, '..', 'mcp', 'stdio-config.json');
const configDestPath = path.join(distDir, 'mcp', 'stdio-config.json');

try {
  // 确保目标目录存在
  fs.mkdirSync(path.dirname(configDestPath), { recursive: true });

  if (fs.existsSync(configSourcePath)) {
    fs.copyFileSync(configSourcePath, configDestPath);
    console.log(`已将 stdio-config.json 复制到 ${configDestPath}`);
  } else {
    console.error(`错误: 配置文件未找到: ${configSourcePath}`);
  }
} catch (error) {
  console.error('复制配置文件时出错:', error);
}

// 复制package.json并更新其内容
console.log('准备package.json...');
const packageJson = require('../../package.json');

// 创建安装说明
const readmeContent = `# ${packageJson.name}

本程序为 Edge MCP Bridge 浏览器扩展的 Native Messaging 主机端。

## 安装说明

1. 确保已安装 Node.js 20 或更高版本
2. 全局安装本程序：
   \`\`\`
   npm install -g ${packageJson.name}
   \`\`\`
3. 从扩展欢迎页复制当前 Extension ID，然后显式注册 Native Messaging 主机：
   \`\`\`
   # Edge 用户级注册（推荐）
   ${packageJson.name} register --browser edge --extension-id <extension-id>

   # 同时注册 Chrome、Chromium 和 Edge
   ${packageJson.name} register --browser all --extension-id <extension-id>

   # 只有明确需要所有用户共享时才执行系统级注册
   sudo ${packageJson.name} register --system --browser all --extension-id <extension-id>
   \`\`\`

## 使用方法

注册完成后，此应用程序由浏览器扩展自动启动，无需手动运行。
`;

fs.writeFileSync(path.join(distDir, 'README.md'), readmeContent);

console.log('复制包装脚本...');
const scriptsSourceDir = path.join(__dirname, '.');
const macOsWrapperSourcePath = path.join(scriptsSourceDir, 'run_host.sh');
const windowsWrapperSourcePath = path.join(scriptsSourceDir, 'run_host.bat');

const macOsWrapperDestPath = path.join(distDir, 'run_host.sh');
const windowsWrapperDestPath = path.join(distDir, 'run_host.bat');

try {
  if (fs.existsSync(macOsWrapperSourcePath)) {
    fs.copyFileSync(macOsWrapperSourcePath, macOsWrapperDestPath);
    console.log(`已将 ${macOsWrapperSourcePath} 复制到 ${macOsWrapperDestPath}`);
  } else {
    console.error(`错误: macOS 包装脚本源文件未找到: ${macOsWrapperSourcePath}`);
  }

  if (fs.existsSync(windowsWrapperSourcePath)) {
    fs.copyFileSync(windowsWrapperSourcePath, windowsWrapperDestPath);
    console.log(`已将 ${windowsWrapperSourcePath} 复制到 ${windowsWrapperDestPath}`);
  } else {
    console.error(`错误: Windows 包装脚本源文件未找到: ${windowsWrapperSourcePath}`);
  }
} catch (error) {
  console.error('复制包装脚本时出错:', error);
}

// 为关键JavaScript文件和macOS包装脚本添加可执行权限
console.log('添加可执行权限...');
const filesToMakeExecutable = ['index.js', 'cli.js', 'run_host.sh']; // cli.js 假设在 dist 根目录

filesToMakeExecutable.forEach((file) => {
  const filePath = path.join(distDir, file); // filePath 现在是目标路径
  try {
    if (fs.existsSync(filePath)) {
      fs.chmodSync(filePath, '755');
      console.log(`已为 ${file} 添加可执行权限 (755)`);
    } else {
      console.warn(`警告: ${filePath} 不存在，无法添加可执行权限`);
    }
  } catch (error) {
    console.error(`为 ${file} 添加可执行权限时出错:`, error);
  }
});

// Write node_path.txt immediately after build to ensure Chrome uses the correct Node.js version.
// This is critical for development mode where dist is deleted on each rebuild.
// The file points to the same Node.js that built the native host.
console.log('写入 node_path.txt...');
const nodePathFile = path.join(distDir, 'node_path.txt');
fs.writeFileSync(nodePathFile, process.execPath, 'utf8');
console.log(`已写入 Node.js 路径: ${process.execPath}`);

console.log('✅ 构建完成');
