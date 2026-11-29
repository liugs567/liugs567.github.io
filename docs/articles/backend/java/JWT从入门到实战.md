---
title: JWT 从入门到实战：通俗理解认证、授权与令牌机制
date: 2026-11-29 15:45:00
---

# JWT 从入门到实战：通俗理解认证、授权与令牌机制

> 本文整理自一次关于 JWT 的对话，从 HTTP 无状态讲起，串起 Cookie / Session / Token、JWT 的三段结构与签名、有效期与刷新、退出登录、安全问题，最后落到 Spring Boot 实现与 RBAC 权限控制。文中示意图均为原文截图。

JWT 是 Java 后端开发、Spring Boot、微服务、前后端分离项目中非常重要的知识点。

但如果直接从 JWT 的三个组成部分开始讲，很容易变成死记硬背。

我建议按照下面这条逻辑学习：

![JWT 知识学习路线](./assets/01-jwt-roadmap.png)

我们从最基础的地方开始。

---

## 一、前置知识：HTTP 为什么需要身份认证？

### 1. 什么是 HTTP？

首先理解一个最基本的概念：

HTTP 是浏览器和服务器之间进行通信的协议。

例如，你访问一个网站：

```http
GET /user/info HTTP/1.1
Host: example.com
```

服务器收到请求后，返回：

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "username": "Tom",
  "age": 20
}
```

整个过程就是：

![浏览器与服务器之间的 HTTP 请求与响应](./assets/02-http-request-response.png)

### 2. HTTP 有一个重要特点：无状态

什么叫无状态？

假设你连续发送两个请求：

```text
第一次请求：GET /user/info
第二次请求：GET /order/list
```

服务器并不会天然知道：

- 第一次请求是谁发的？
- 第二次请求是不是同一个人？
- 这个用户是否已经登录？

因为 HTTP 协议本身不负责保存用户的登录状态。

这就是 HTTP 的无状态性（Stateless）。

注意：

无状态不代表服务器不能保存数据，而是 HTTP 协议本身不会自动记住上一次请求的身份信息。

### 3. 那服务器如何知道用户是谁？

这就引出了两个重要概念：

- 身份认证（Authentication）
- 身份授权（Authorization）

它们非常容易混淆。

| 概念 | 解决的问题 | 例子 |
| --- | --- | --- |
| 身份认证 | 你是谁？ | 用户名、密码登录 |
| 身份授权 | 你能做什么？ | 管理员可以删除用户 |

举个例子：

你登录一个后台管理系统。

服务器验证用户名和密码，确认你是 Tom。

这是身份认证。

接下来，Tom 想删除一个用户，但是他只有普通用户权限。

服务器拒绝操作。

这是身份授权。

记住：认证解决身份问题，授权解决权限问题。

---

## 二、Cookie、Session、Token 是什么？

在理解 JWT 之前，必须先搞清楚这三个概念。

### 1. Cookie：浏览器帮你保存的小纸条

Cookie 是浏览器保存的一小段数据。

例如，服务器可以在登录成功后返回：

```http
HTTP/1.1 200 OK
Set-Cookie: userId=1001; Path=/
```

浏览器收到之后，就会保存这个 Cookie。

以后访问同一个适用范围内的网站时，浏览器会自动携带：

```http
GET /user/info HTTP/1.1
Cookie: userId=1001
```

这样服务器就可以通过 Cookie 识别用户。

可以把 Cookie 理解为：

> 服务器给浏览器的一张小纸条，浏览器负责保存，并在符合条件的请求中自动带上。

### 2. Session：服务器保存的用户登录档案

Cookie 只负责保存数据。

那么服务器如何知道这个用户是否真的登录了？

这就需要 Session。

假设 Tom 登录成功：

服务器创建一个 Session：

```text
Session ID：abc123

Session 数据：
{
    userId: 1001,
    username: "Tom",
    role: "admin"
}
```

服务器把 Session ID 返回给浏览器：

```http
Set-Cookie: JSESSIONID=abc123; HttpOnly
```

浏览器以后请求时自动携带：

```http
Cookie: JSESSIONID=abc123
```

服务器根据 `abc123` 找到对应的 Session，就知道：

这个请求来自 Tom，而且 Tom 已经登录。

整个过程：

![Session 登录流程：用户登录后服务器创建 Session](./assets/03-session-flow.png)

这里有个非常重要的关系：

- Cookie：客户端保存数据的机制。
- Session：服务器保存用户会话状态的机制。
- Session ID：客户端和服务器之间关联会话的凭证。

Cookie 和 Session 不是同一个东西，它们经常配合使用。

### 3. Session 有什么问题？

假设你的网站访问量很大，有三台服务器：

![多台服务器各存 Session，只有服务器 A 保存了 Tom 的登录状态](./assets/04-session-multi-server.png)

Tom 登录时，请求被分配到服务器 A。

A 创建了 Session。

但是下一次请求可能被负载均衡分配到服务器 B。

B 查不到 Session，就可能认为 Tom 没有登录。

解决办法包括：

- Session 共享，例如使用 Redis 存储 Session。
- Session 粘性会话，让同一个用户始终访问同一台服务器。

但是有没有办法，让服务器不需要保存每个用户的登录状态？

这就是 JWT 要解决的核心问题之一。

---

## 三、Token 是什么？为什么需要 Token？

### 1. Token 的基本思想

Token 翻译过来就是令牌。

你可以把它理解为一张服务器认可的身份证明。

例如：

Tom 登录成功后，服务器生成一个 Token：

```text
eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOjEwMDEsInVzZXJuYW1lIjoiVG9tIn0.signature
```

服务器把这个 Token 返回给浏览器。

以后浏览器每次请求，都携带这个 Token：

```http
GET /user/info HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

服务器拿到 Token，验证它是否合法。

如果合法，就知道请求对应哪个用户。

整个过程不再依赖服务器为每个用户保存一份 Session。

### 2. Token 和 Session 的区别

| 对比 | Session | Token |
| --- | --- | --- |
| 用户状态 | 通常保存在服务器 | 通常由客户端持有凭证 |
| 客户端保存 | Session ID | Token |
| 服务器验证 | 查询 Session | 验证 Token |
| 多服务器部署 | 需要共享 Session 或粘性会话 | 可以共享验证密钥 |
| 是否天然支持撤销 | 可以删除 Session | 自包含 Token 通常需要额外机制 |
| 是否必须使用 Cookie | 不是 | 不是 |

这里有一个容易产生的误区：

Token 不等于 JWT。

Token 是一种身份凭证的统称，JWT 是一种具体的 Token 格式。

常见 Token 有：

- JWT：令牌中包含声明信息，并通过签名验证。
- 随机字符串 Token：服务器生成随机字符串，再通过 Redis 等存储对应用户信息。

例如：

```text
JWT：
服务器可以从令牌中解析用户 ID 等信息。

随机字符串 Token：
服务器需要根据令牌去 Redis 查询用户信息。
```

JWT 就是我们今天的重点。

---

## 四、JWT 到底是什么？

JWT 全称：

JSON Web Token（JSON 网络令牌）

它是一种开放标准（RFC 7519），用于在不同系统之间安全地传递声明信息。

先看一个实际例子：

```json
{
  "userId": 1001,
  "username": "Tom",
  "role": "admin"
}
```

假设我们把这份用户信息放进 JWT 中，再加上数字签名。

那么服务器收到 JWT 后，就可以：

1. 读取其中的用户信息。
2. 验证数字签名。
3. 判断令牌是否过期。
4. 确认令牌是否可信。

这就是 JWT 的核心思想。

### 1. JWT 长什么样？

JWT 通常由三部分组成，中间用两个英文句点 `.` 分隔。

![JWT 的三段结构](./assets/05-jwt-structure.png)

记住：

```text
JWT = Header.Payload.Signature
```

接下来分别讲解。

### 2. 第一部分：Header（头部）

Header 主要描述 JWT 的基本信息。

例如：

```json
{
  "alg": "HS256",
  "typ": "JWT"
}
```

两个字段：

| 字段 | 含义 |
| --- | --- |
| alg | 签名算法 |
| typ | Token 类型 |

其中 `HS256` 是什么意思？

拆开来看：

- HS：HMAC with SHA。
- 256：使用 SHA-256 哈希算法。

它表示使用 HMAC-SHA256 算法生成签名。

先不用急着研究算法细节，记住：

Header 告诉服务器，这个 JWT 使用什么算法进行签名。

### 3. 第二部分：Payload（载荷）

Payload 是 JWT 中最有业务价值的部分。

例如：

```json
{
  "userId": 1001,
  "username": "Tom",
  "role": "admin",
  "exp": 1795600000
}
```

这里存放的是声明（Claims）。

常见字段：

| 字段 | 含义 |
| --- | --- |
| sub | 令牌代表的主体，通常是用户标识 |
| iss | 签发者 |
| aud | 接收者 |
| exp | 过期时间 |
| iat | 签发时间 |
| nbf | 生效时间 |
| jti | JWT 唯一标识 |

这些属于 JWT 标准定义的注册声明。

你也可以自定义业务字段：

```json
{
  "userId": 1001,
  "username": "Tom",
  "role": "admin",
  "departmentId": 10
}
```

但是有一个非常重要的知识点：

> **Payload 默认不是加密的！**
>
> JWT 的 Header 和 Payload 通常只是经过 Base64URL 编码。
>
> 任何拿到 JWT 的人，都可能解码并读取其中的信息。

比如你把密码放进去：

```json
{
  "username": "Tom",
  "password": "123456"
}
```

这是非常危险的！

不要把密码、银行卡信息、隐私数据等敏感信息直接放进普通 JWT。

### 4. 前置知识：Base64 到底是什么？

很多人在这里会产生误解。

为什么说 JWT 经过 Base64URL 编码，却又说它没有加密？

因为 Base64 是一种编码方式，不是加密算法。

例如：

原始字符串：

```text
hello
```

Base64 编码后：

```text
aGVsbG8=
```

任何人都可以解码：

```text
aGVsbG8= → hello
```

所以：

| 操作 | 作用 | 能否直接还原 |
| --- | --- | --- |
| Base64 编码 | 改变数据表示形式 | 可以 |
| 加密 | 保护数据内容 | 需要密钥 |
| 哈希 | 生成摘要 | 通常不可逆 |
| 数字签名 | 验证来源和完整性 | 不是加密 |

JWT 使用的是 Base64URL，而不是普通 Base64。它主要是为了让编码结果适合放在 URL 和 HTTP Header 中。

---

## 五、最重要的部分：Signature（数字签名）

如果 JWT 的 Payload 谁都能读取，那么别人是不是也可以修改？

例如：

原始 Payload：

```json
{
  "userId": 1001,
  "role": "user"
}
```

有人修改成：

```json
{
  "userId": 1001,
  "role": "admin"
}
```

如果服务器只读取 Payload，不验证它，那么攻击者就能伪造管理员身份。

这显然不行。

所以 JWT 引入了 Signature（签名）。

### 1. 签名到底是什么？

先理解一个概念：

签名的核心作用是验证数据是否被篡改，以及是否由持有对应密钥的一方签发。

以 HS256 为例，签名过程可以简化为：

```text
原始 Header + "." + 原始 Payload
                ↓
           HMAC-SHA256
                ↓
             密钥
                ↓
             Signature
```

用公式表示：

$$
Signature = HMAC_{SHA256}(H.P, Secret)
$$

其中：

- H：编码后的 Header。
- P：编码后的 Payload。
- Secret：服务器掌握的密钥。
- Signature：生成的签名。

注意：实际 HMAC 的输入是 `H.P` 这个字符串，密钥作为 HMAC 的密钥参数。

### 2. 为什么修改 Payload 后会验证失败？

我们模拟一下。

假设服务器有一个密钥：

```text
Secret = my-secret-key
```

Tom 登录成功，服务器生成：

```json
{
  "userId": 1001,
  "role": "user"
}
```

服务器计算出签名：

```text
Signature = ABC123
```

最终 JWT：

```text
Header.Payload.ABC123
```

现在攻击者把 Payload 修改成：

```json
{
  "userId": 1001,
  "role": "admin"
}
```

但是攻击者不知道服务器的 Secret，无法生成与修改后内容匹配的合法签名。

服务器收到修改后的 JWT，会重新计算签名并验证：

```text
原始签名：ABC123
重新计算：XYZ789

两者不一致！
```

于是拒绝请求。

![JWT 签名验证过程](./assets/06-signature-verification.png)

这就是 JWT 的核心安全机制。

注意两个概念的区别：

- 签名：防止别人篡改数据，验证数据完整性。
- 加密：防止别人读取数据，保护数据机密性。

普通 JWT 是签名令牌，不是加密令牌。

---

## 六、JWT 的完整工作流程

前面讲了三个组成部分，现在把它们串起来。

假设我们有一个 Spring Boot 后端和 Vue 前端。

### 1. 用户登录

Vue 发送请求：

```http
POST /login
Content-Type: application/json

{
  "username": "Tom",
  "password": "123456"
}
```

### 2. 后端验证账号密码

Spring Boot 查询数据库：

```sql
SELECT * FROM sys_user
WHERE username = 'Tom';
```

然后校验密码。

注意，实际项目中应该使用 BCrypt 等密码哈希方案验证密码，而不是明文存储和直接比较明文密码。

如果验证成功，后端就知道：

```text
当前用户 ID = 1001
```

### 3. 后端生成 JWT

后端生成 Payload：

```json
{
  "userId": 1001,
  "username": "Tom",
  "role": "admin",
  "iat": 1795590000,
  "exp": 1795597200
}
```

然后：

```text
Header + Payload + Secret
            ↓
        生成签名
            ↓
         JWT
```

### 4. 返回 JWT 给前端

响应：

```json
{
  "code": 200,
  "message": "登录成功",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiJ9..."
  }
}
```

前端收到后保存 Token。

### 5. 前端访问其他接口

例如查询用户订单：

```http
GET /order/list HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

这里的 `Bearer` 是一种 HTTP 身份认证方案，意思是持有这个令牌即可作为凭证使用。

### 6. 后端验证 JWT

后端收到请求后：

1. 从 Authorization 请求头获取 Token。
2. 验证 JWT 签名。
3. 检查是否过期。
4. 检查签发者、接收者等必要声明。
5. 解析 userId。
6. 获取用户身份及权限。
7. 执行业务逻辑。

![JWT 登录与请求流程](./assets/07-login-flow.png)

这里你应该形成一个非常重要的理解：

JWT 不是每次请求都重新登录，而是登录时签发一次，后续请求通过携带 JWT 来证明身份。

---

## 七、JWT 的有效期与刷新机制

这是实际项目中非常重要的一部分。

### 1. JWT 为什么需要过期时间？

假设 Tom 登录成功，拿到了 JWT。

如果这个 JWT 永远有效，会发生什么？

假如 Tom 的电脑被盗，别人拿到了他的 Token，就可以一直使用 Tom 的身份访问系统。

所以 JWT 通常会设置过期时间。

例如：

```json
{
  "userId": 1001,
  "exp": 1795597200
}
```

`exp` 表示过期时间，是 Unix 时间戳，单位是秒。

服务器验证 JWT 时，会检查当前时间是否超过 `exp`。

```text
当前时间 < exp  → 尚未过期
当前时间 >= exp → 已经过期
```

注意：即使签名正确，只要过期了，服务器也应该拒绝。

### 2. Access Token 和 Refresh Token

这里又引出两个重要概念。

- Access Token：访问令牌。
- Refresh Token：刷新令牌。

为什么需要两个？

假设我们让 JWT 有效期为 30 天：

用户登录一次，30 天内都不用重新登录。

但是如果 Token 泄露，攻击者也可以使用它 30 天。

如果把有效期设置为 10 分钟：

安全性提高了，但用户每隔 10 分钟就要重新登录一次，体验很差。

怎么办？

采用双 Token 机制。

![双 Token 机制](./assets/08-access-refresh-token.png)

工作流程：

第一步：用户登录

服务器返回：

```json
{
  "accessToken": "access_xxx",
  "refreshToken": "refresh_xxx"
}
```

第二步：正常访问业务接口

```http
GET /user/info
Authorization: Bearer access_xxx
```

第三步：Access Token 过期

服务器返回：

```http
401 Unauthorized
```

第四步：前端使用 Refresh Token 刷新

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "refresh_xxx"
}
```

第五步：服务器验证 Refresh Token

验证通过后，返回新的 Access Token。

```json
{
  "accessToken": "new_access_xxx"
}
```

前端继续访问业务接口。

这样用户就不需要频繁输入账号密码了。

这里有个容易忽略的细节：

Refresh Token 也需要验证有效期、签名、撤销状态等。实际项目中，通常还会在服务端保存 Refresh Token 的会话记录，并考虑轮换机制。

---

## 八、JWT 是无状态的吗？退出登录怎么实现？

这是很多人刚接触 JWT 时最困惑的问题。

### 1. JWT 为什么说是无状态？

传统 Session：

```text
用户请求
   ↓
服务器查询 Session
   ↓
获取用户信息
```

JWT：

```text
用户请求
   ↓
验证 JWT 签名
   ↓
从 Payload 读取用户信息
```

服务器可以不必保存每个用户的登录状态。

这就是 JWT 的无状态优势。

但是注意：

无状态不等于服务器完全不保存任何数据。

例如：

- 用户权限可能需要从数据库查询。
- 用户是否被禁用可能需要实时查询。
- Refresh Token 可能存储在 Redis。
- 黑名单 Token 可能存储在 Redis。

JWT 只是允许你减少对服务端会话状态的依赖。

### 2. JWT 如何退出登录？

Session 很简单：

```java
session.invalidate();
```

直接销毁 Session 即可。

但是 JWT 不一样。

假设 Tom 拿着一个有效期 30 分钟的 JWT。

即使前端删除了这个 JWT：

```javascript
localStorage.removeItem("token");
```

也只是在 Tom 自己的浏览器中删除了 Token。

如果攻击者之前已经复制了这个 Token，仍然可以继续使用。

因此，删除前端 Token 不等于服务器撤销了 Token。

常见解决方案：

#### 方案一：短期 JWT

把 Access Token 有效期设置得比较短。

例如 10～15 分钟。

用户退出登录后删除前端 Token，剩余有效时间不会太长。

缺点：在 Token 真正过期前，已经泄露的 Token 仍然可以使用。

#### 方案二：Redis 黑名单

用户退出登录时，把当前 Token 的唯一标识 `jti` 放入 Redis：

```text
Key：jwt:blacklist:token123
Value：1
TTL：Token 剩余有效时间
```

以后每次请求：

```text
验证 JWT
   ↓
检查 jti 是否在黑名单
   ↓
在黑名单 → 拒绝
不在黑名单 → 继续
```

优点：可以主动撤销 Token。

缺点：每次请求需要额外查询 Redis，部分无状态优势就没有了。

#### 方案三：Refresh Token 撤销

用户退出登录时，撤销服务器保存的 Refresh Token 会话。

这样用户就不能再通过 Refresh Token 获取新的 Access Token。

但已经签发的 Access Token 在过期之前，通常仍然有效，除非同时使用黑名单等机制。

---

## 九、JWT 的安全问题

JWT 看起来很方便，但实际开发中有不少安全细节。

### 1. 密钥泄露

HS256 使用服务器共享密钥签名。

例如：

```java
private static final String SECRET = "123456";
```

这就很危险。

原因：

如果攻击者拿到了 Secret，就可能自己生成合法签名的 JWT。

例如：

```json
{
  "userId": 1001,
  "role": "admin"
}
```

攻击者可以伪造一个管理员 Token。

正确做法：

- 使用足够强的随机密钥。
- 不要将密钥提交到 GitHub。
- 通过环境变量或密钥管理系统注入。
- 定期轮换密钥，并考虑密钥版本。

### 2. HS256 和 RS256 有什么区别？

这是 JWT 进阶中非常重要的知识。

![HS256 对称签名与 RS256 非对称签名对比](./assets/09-hs256-rs256.png)

举个微服务的例子：

```text
认证服务 Auth
    │
    │ 使用私钥签发 JWT
    ▼
   JWT
    │
    ├──────────► 用户服务：使用公钥验证
    │
    ├──────────► 订单服务：使用公钥验证
    │
    └──────────► 商品服务：使用公钥验证
```

这样用户服务、订单服务和商品服务只需要公钥，不需要拥有能够签发 Token 的私钥。

这可以降低密钥泄露带来的风险。

### 3. JWT 应该存在哪里？

前端拿到 JWT 后，需要保存。

常见选择：

| 保存位置 | 特点 | 风险 |
| --- | --- | --- |
| localStorage | 持久保存，使用方便 | XSS 可以读取 |
| sessionStorage | 页面会话期间保存 | XSS 可以读取 |
| HttpOnly Cookie | JavaScript 无法直接读取 | 需要考虑 CSRF |
| 内存变量 | 页面刷新后通常丢失 | 生命周期较短 |

这里需要理解两个前置知识：

XSS：跨站脚本攻击

攻击者通过某种方式在你的网页中执行恶意 JavaScript。

如果 Token 放在 localStorage 中，恶意脚本可能读取 Token 并发送出去。

CSRF：跨站请求伪造

攻击者诱导用户访问恶意网站，利用浏览器自动携带 Cookie 的特点，向目标网站发起请求。

所以：

- localStorage 需要重点防范 XSS。
- Cookie 认证需要重点考虑 CSRF。
- HttpOnly 可以阻止 JavaScript 读取 Cookie，但不能阻止浏览器自动发送 Cookie。
- Cookie 可以结合 SameSite、Secure、CSRF Token 等机制防护。

没有绝对完美的存储位置，要结合应用架构设计。

对于生产环境，尤其要避免把长期有效的 Refresh Token 暴露给容易受到 XSS 影响的 JavaScript 环境。

---

## 十、Spring Boot 中 JWT 是如何实现的？

前面我们一直以 Spring Boot 为例，现在把它和实际项目联系起来。

首先理解一个知识点：

### 1. Filter（过滤器）是什么？

你有一个 Spring Boot 项目：

```text
/user/info
/order/list
/product/list
/admin/delete
```

如果每个接口都写一次 Token 验证：

```java
@GetMapping("/user/info")
public Object userInfo() {
    // 验证 JWT
}

@GetMapping("/order/list")
public Object orderList() {
    // 验证 JWT
}
```

是不是很麻烦？

而且容易遗漏。

所以我们希望：

所有请求进入业务接口之前，统一进行身份验证。

这就是过滤器的用途之一。

Filter 是 Java Servlet 规范提供的组件，可以在请求到达 Spring MVC Controller 之前执行逻辑。

![Spring Boot 请求处理流程](./assets/10-spring-filter-chain.png)

注意：Spring Security 本身也有自己的过滤器链。实际项目通常使用 Spring Security 的认证过滤器完成 JWT 解析，不需要额外再写一套重复验证的 Filter。

### 2. JWT 工具类

通常我们会封装一个工具类：

```java
public class JwtUtil {

    // 生成 Token
    public static String createToken(Long userId) {
        // 创建 JWT
        return "...";
    }

    // 验证 Token
    public static boolean verifyToken(String token) {
        // 验证签名、过期时间等
        return true;
    }

    // 获取用户 ID
    public static Long getUserId(String token) {
        // 解析 Payload
        return 1001L;
    }
}
```

这里是逻辑示意，并非可以直接用于生产的完整实现。

实际项目建议使用成熟 JWT 库，例如 Java JWT（JJWT）或 Nimbus JOSE + JWT。

### 3. 登录接口

```java
@PostMapping("/login")
public Result login(@RequestBody LoginDTO dto) {

    // 1. 查询用户
    User user = userService.getByUsername(dto.getUsername());

    // 2. 校验密码
    if (user == null ||
        !passwordEncoder.matches(
            dto.getPassword(), user.getPassword())) {
        throw new RuntimeException("账号或密码错误");
    }

    // 3. 生成 JWT
    String token = jwtUtil.createToken(user.getId());

    // 4. 返回 Token
    return Result.success(token);
}
```

这里的 `PasswordEncoder` 可以使用 BCrypt 实现。

### 4. 过滤器验证 JWT

逻辑大致如下：

```java
public void doFilter(ServletRequest request,
                     ServletResponse response,
                     FilterChain chain) {

    HttpServletRequest req = (HttpServletRequest) request;

    // 1. 获取请求头
    String header = req.getHeader("Authorization");

    // 2. 提取 Bearer Token
    String token = extractToken(header);

    // 3. 验证 Token
    if (token != null && jwtUtil.verifyToken(token)) {

        // 4. 获取用户 ID
        Long userId = jwtUtil.getUserId(token);

        // 5. 设置当前用户身份
        setCurrentUser(userId);
    }

    // 6. 继续执行后续请求
    chain.doFilter(request, response);
}
```

真实实现还需要处理异常、未登录请求、认证上下文清理、公开接口放行等问题。

### 5. ThreadLocal 又是什么？

你可能会发现：

过滤器拿到了 userId，但是 Controller 怎么获取当前登录用户？

常见做法之一是使用 ThreadLocal。

ThreadLocal 可以理解为：

每个线程都有自己独立的一份变量副本。

例如：

```java
public class UserContext {

    private static final ThreadLocal<Long> USER =
        new ThreadLocal<>();

    public static void setUserId(Long userId) {
        USER.set(userId);
    }

    public static Long getUserId() {
        return USER.get();
    }

    public static void clear() {
        USER.remove();
    }
}
```

过滤器中：

```java
UserContext.setUserId(userId);
```

Controller 中：

```java
@GetMapping("/user/info")
public Object info() {

    Long userId = UserContext.getUserId();

    return userService.getById(userId);
}
```

这样业务代码就不用每个方法都传递 userId。

但一定要注意：

请求结束后必须清理 ThreadLocal。

因为 Web 服务器通常使用线程池，线程会被复用。如果不清理，可能造成用户信息串用。

实际开发中通常在 Filter 的 `finally` 中调用 `clear()`，或使用 Spring Security 的 `SecurityContextHolder` 管理认证上下文。

---

## 十一、认证和授权不是一回事：JWT 如何实现权限控制？

现在我们已经能识别用户身份了。

但还有一个问题：

Tom 是管理员还是普通用户？

假设 JWT 中有：

```json
{
  "userId": 1001,
  "role": "admin"
}
```

那么后端就可以根据用户角色进行权限判断。

例如：

```java
if ("admin".equals(user.getRole())) {
    // 允许删除用户
} else {
    // 拒绝操作
}
```

但是实际项目中通常会采用 RBAC 权限模型。

RBAC 全称：

Role-Based Access Control，基于角色的访问控制。

理解下面这几个概念：

| 概念 | 例子 |
| --- | --- |
| 用户 User | Tom |
| 角色 Role | admin |
| 权限 Permission | user:delete |
| 资源 Resource | 用户管理接口 |

关系：

![RBAC：用户 → 角色 → 权限 → 资源](./assets/11-rbac.png)

JWT 负责证明用户身份。

RBAC 负责判断用户有没有操作权限。

这里还有一个实际项目中的注意点：

如果把角色和权限直接放进 JWT，那么用户被降权之后，旧 JWT 中的权限信息可能仍然有效，直到 Token 过期。

所以权限变化频繁的系统，通常需要额外的权限版本、数据库校验、缓存刷新或短期 Token 机制。

---

## 十二、JWT 在微服务中为什么特别常见？

结合前面学过的微服务架构，来看一个典型场景。

假设有一个系统：

- 用户服务
- 订单服务
- 商品服务
- 支付服务

如果使用 Session，会面临一个问题：

每个服务如何知道用户的登录状态？

如果每个服务都有自己的 Session，就会出现状态不一致的问题。

而 JWT 可以解决其中一部分问题。

![微服务 JWT 认证架构](./assets/12-microservice-architecture.png)

假设认证服务使用 RS256：

1. 用户登录，认证服务签发 JWT。
2. 前端携带 JWT 请求网关。
3. 网关验证 JWT。
4. 网关将请求转发到订单服务。
5. 订单服务也可以使用公钥验证 JWT。
6. 订单服务获取 userId，查询订单。

这样就不需要每个微服务都向认证服务询问用户是否登录。

不过，实际系统还需要考虑：

- 网关和内部服务之间的信任边界。
- 服务之间的调用身份。
- Token 的受众（aud）校验。
- 服务权限与用户权限的区分。
- Token 泄露后的撤销机制。

### JWT 和 OAuth2、SSO 有什么关系？

这三个概念经常同时出现，但不是同一层面的东西。

| 技术 | 主要解决的问题 |
| --- | --- |
| JWT | 令牌的数据格式和签名验证 |
| OAuth 2.0 | 授权框架，规定如何获得和使用访问令牌 |
| OpenID Connect | 在 OAuth 2.0 基础上增加身份认证能力 |
| SSO | 单点登录，一次登录访问多个系统 |

例如：

你登录公司统一认证平台后，可以访问 OA、CRM、ERP，不需要每个系统重复登录。

这就是 SSO。

OAuth 2.0 / OpenID Connect 可以用来构建这样的认证授权体系，而 JWT 经常被用作其中的令牌格式。

但要记住：

OAuth 2.0 不等于 JWT，JWT 也不等于 SSO。

---

## 十三、JWT 的优缺点总结

| 优点 | 缺点 |
| --- | --- |
| 不必为每个用户保存 Session | Token 泄露后可能被冒用 |
| 适合分布式系统 | 主动撤销比较麻烦 |
| 可以跨服务验证身份 | Payload 默认可以被读取 |
| 支持自定义声明 | Token 可能比较长 |
| 可以使用非对称签名 | 密钥管理有复杂度 |

什么时候适合使用 JWT？

- 前后端分离系统。
- 分布式后端。
- 微服务架构。
- 多个系统需要共享身份认证结果。
- 希望减少服务端 Session 状态管理。

什么时候不一定需要 JWT？

- 简单的传统 MVC 网站。
- 主要使用服务端页面和 Cookie 的系统。
- 需要频繁、即时撤销登录状态的系统。

这些场景使用 Session 可能更简单。

---

## 十四、最后建立一张完整的知识地图

把今天的知识串起来：

![JWT 核心知识体系](./assets/13-knowledge-map.png)

---

## 十五、检验一下是否真正理解了 JWT

下面 5 道题可以检验你有没有理解核心思想。

### 1. HTTP 无状态意味着什么？

- A. 服务器不能保存任何数据
- B. HTTP 本身不会自动记住上一次请求的用户身份
- C. 浏览器不能保存 Cookie

### 2. JWT 的 Payload 被修改后，为什么通常无法通过验证？

- A. 因为 Payload 被加密了
- B. 因为 Base64 无法解码
- C. 因为修改后的内容无法匹配原来的签名

### 3. JWT 的 Payload 能不能存储用户密码？

- A. 可以，因为 JWT 是加密的
- B. 不应该，因为普通 JWT 的 Payload 可以被解码读取
- C. 可以，只要设置 exp

### 4. HS256 和 RS256 最核心的区别是什么？

- A. HS256 用共享密钥，RS256 使用公钥和私钥
- B. HS256 加密，RS256 不加密
- C. HS256 不能验证签名

### 5. 前端删除 localStorage 中的 JWT，是否代表服务器撤销了这个 Token？

- A. 是，服务器会自动知道
- B. 不是，别人持有的副本仍可能有效
- C. 只有使用 RS256 才会撤销

<details open>
<summary>参考答案</summary>

1. **B**：HTTP 无状态是指协议本身不会自动记住上一次请求的身份。
2. **C**：Payload 被修改后，原签名就无法与新内容匹配。
3. **B**：JWT 只是编码和签名，Payload 可以被解码读取。
4. **A**：HS256 用同一个共享密钥签名和验证，RS256 用私钥签名、公钥验证。
5. **B**：前端删除只是删掉本地副本，服务端签发的 Token 在过期前仍然有效。

</details>

### 接下来建议深入学习什么？

我建议按照这个顺序继续：

1. Spring Security：理解认证过滤器链、SecurityContext、Authentication、授权机制。这是 Spring Boot 中实现 JWT 的重要基础。
2. RBAC 权限模型：理解用户、角色、权限、菜单、接口之间的关系。
3. OAuth2 + OIDC：理解大型系统的统一认证和单点登录。
4. 微服务 JWT 认证：理解 Gateway、认证中心、公钥验证、服务间身份传递。

其中我最建议下一步学习 Spring Security + JWT 完整实战：从 Vue 登录开始，写出 Spring Boot 登录接口、JWT 工具类、过滤器、权限注解，再实现退出登录和 Refresh Token。这样就能把今天的理论真正串成一个可运行的认证系统。