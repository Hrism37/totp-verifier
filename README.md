# 离线验证器（totp-verifier）

一个轻量的 Android 离线 TOTP 验证码生成与核对工具。界面是一个单文件 HTML，装在极简的 WebView 壳里：不联网、不存储、不申请权限（连 `INTERNET` 权限都没有）。

![浅色](docs/light.png)
![深色](docs/dark.png)

## 功能

- Base32 密钥输入（宽容空格、连字符、大小写和 `=` 填充），支持 SHA-1 / SHA-256 / SHA-512
- 6 位或 8 位验证码、30 秒或 60 秒周期
- 大号验证码与剩余秒数进度条，一键复制
- 核对输入：校验当前周期及 ±1 个周期（容差 1 个周期），并提示结果
- 浅色 / 深色自动跟随系统，小屏自适应，减少动效 / 增强对比度无障碍适配

## 隐私

- 密钥和验证码只存在于本次页面的内存里，不写入任何存储，关掉 App 就没了
- 页面自带 CSP `default-src 'none'; connect-src 'none'`，App 不声明网络权限，WebView 也禁了网络加载和 file/content 访问
- 没有第三方依赖、没有统计、没有联网

## 直接用网页版

`app/src/main/assets/index.html` 就是完整应用，可直接在任何浏览器离线打开。

## 构建

只在 GitHub Actions 上构建（见 `.github/workflows/android.yml`）：

- 推送到 `main` 会自动跑测试、打 debug + release APK，并发布到 Releases（tag `v1.0.0`）
- 也可以手动触发 workflow，产物在 Actions 的 `app-apk` artifact 里

本地签名：`tools/gen-keystore.sh` 生成 `totp-signing/totp-release.jks`，通过 `keystore.properties` 或环境变量 `KEYSTORE_PATH / KEYSTORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD` 提供给 Gradle。release 签名密码在 GitHub Secrets 里（`KEYSTORE_BASE64`、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD`）。

## 测试

```sh
node tests/totp.test.mjs
```

覆盖 RFC 4226 / RFC 6238 官方向量、Base32 解码、SHA-1/256/512 与 HMAC 对比 Node crypto、CSP 无外联检查。

## 局限

- 密钥不持久化（有意的）：每次打开都要重新粘贴；如需长期使用，请把它和系统验证器配合使用
- 核对只在本机做，靠 ±1 周期容差；真正的服务器校验以服务端时钟为准
