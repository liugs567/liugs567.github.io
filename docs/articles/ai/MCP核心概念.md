---
title: MCP 核心概念
date: 2026-11-29 15:30:00
---

# MCP 核心概念

> 本文整理自一次关于 MCP 的对话，用一个「高速公路智能管控 Agent」的业务场景，把 Host / Client / Server、Tools / Resources / Prompts、JSON-RPC 2.0 与传输层这些概念串成一条完整链路。文中示意图均为原文截图。

## 一、先建立整体认识：Agent 为什么需要 MCP？

学习 MCP，最重要的是先理解一个问题：

**Agent 如何使用外部系统的能力？**

例如，你有一个 AI Agent，希望它能够：

- 查询 MySQL 数据库。
- 读取本地文件。
- 搜索 GitHub 项目。
- 调用天气 API。
- 操作浏览器。
- 查询高速公路路网和管控设备。
- 创建管控方案，甚至调用业务系统执行操作。

这些事情，单靠大语言模型本身是做不到的。

大语言模型擅长的是理解、推理、规划和生成内容，但它本身并不天然拥有访问数据库、读取文件、调用业务接口的权限和能力。

因此，需要给 Agent 接入外部工具。

### 1. 最原始的方式：给 Agent 编写工具

假设你现在开发一个 Java Agent，需要让它查询数据库。

你可以直接编写一个 Java 方法：

```java
public List<Device> queryDevices(String roadId) {
    // 查询数据库
    return deviceRepository.findByRoadId(roadId);
}
```

然后将这个方法注册成 Agent 的一个工具。

当用户说：

> 查询 G25 高速公路上的所有摄像头。

Agent 理解用户意图后，决定调用 `queryDevices`。

整个过程大概是：

![Agent 调用本地工具方法的完整流程](./assets/01-agent-tool-call.png)

这个方式完全可行。

但很快会遇到一个问题。

### 2. 问题来了：工具越来越多，系统越来越复杂

假设你需要让 Agent 使用：

- MySQL 查询工具。
- PostgreSQL 查询工具。
- Neo4j 图数据库工具。
- GitHub 工具。
- 文件系统工具。
- 天气工具。
- 企业业务系统工具。

每个工具的接入方式可能都不一样。

例如：

| 外部系统 | 接入方式 |
| --- | --- |
| MySQL | 自己编写 JDBC 方法 |
| GitHub | 调用 GitHub API |
| 文件系统 | 自己编写文件读取方法 |
| 天气服务 | 调用天气 HTTP API |
| Neo4j | 使用 Neo4j Driver |

如果每开发一个 Agent，就重新编写一套接入代码，会产生很多重复工作。

还有一个更麻烦的问题：

**不同的 Agent，如何复用同一套工具？**

例如：

- Agent A 想查询 GitHub。
- Agent B 也想查询 GitHub。
- Agent C 还是想查询 GitHub。

难道每个 Agent 都要重新实现 GitHub 的接入逻辑吗？

这就是 MCP 想解决的核心问题。

### 3. MCP 到底是什么？

MCP 全称：

**Model Context Protocol（模型上下文协议）。**

可以把它理解为：

> MCP 是一套标准化的通信协议，规定 AI 应用如何发现、理解和使用外部系统提供的能力与数据。

注意三个关键词：

- **标准化**：统一通信格式和调用方式。
- **发现**：Agent 可以知道外部系统提供了什么能力。
- **调用**：Agent 可以按照约定调用这些能力。

一个很形象的类比：

![USB-C 接口：设备只要遵循同一标准就能互连](./assets/02-usb-c.png)

![MCP：AI 应用与外部服务遵循同一协议即可互通](./assets/03-mcp-as-usb-c.png)

所以可以记住：

**MCP 不是一个数据库，也不是一个 AI 模型，更不是 Agent 本身。它是一套连接 AI 应用与外部能力的协议标准。**

官方将 MCP 定位为一种上下文和能力交换协议。它并不规定 Agent 应该如何思考、规划或使用大模型。

## 二、理解 MCP 的三大核心角色

这是 MCP 最重要的架构知识。

MCP 主要涉及三个角色：

1. Host
2. Client
3. Server

先看架构图：

![Host / Client / Server 三层架构](./assets/04-architecture.png)

现在逐个理解。

### 1. Host：宿主应用

Host 就是承载 Agent 的应用程序。

例如：

- Claude Desktop
- Claude Code
- VS Code（集成 MCP 功能时）
- 你自己开发的 Java Agent 应用

Host 主要负责：

- 管理大模型。
- 管理 MCP Client。
- 管理 MCP Server 的连接。
- 将工具信息提供给大模型。
- 协调工具调用和结果返回。
- 管理用户授权和安全策略。

通俗理解：

**Host 就是 Agent 的家，负责管理整个 Agent 的运行环境。**

### 2. Client：客户端

Client 是 Host 内部负责连接 MCP Server 的组件。

例如：

你的 Agent 需要同时连接 MySQL、GitHub 和 Neo4j 三个 MCP Server。

那么 Host 内部通常会创建三个 MCP Client：

| MCP Client | 连接对象 |
| --- | --- |
| Client A | MySQL MCP Server |
| Client B | GitHub MCP Server |
| Client C | Neo4j MCP Server |

这里有个非常重要的规则：

**一个 MCP Client 对应一个 MCP Server 连接。**

不是一个 Client 同时管理所有 Server 的协议连接，而是 Host 可以管理多个 Client。

Client 负责：

- 与 Server 建立连接。
- 获取 Server 提供的能力列表。
- 发送工具调用请求。
- 接收工具调用结果。
- 处理连接和协议通信。

### 3. Server：服务端

Server 是最值得关注的部分。

它是一个独立的程序，负责向 Agent 提供具体能力。

例如：

![常见的 MCP Server 及其提供的能力](./assets/05-mcp-server-capabilities.png)

例如，MySQL MCP Server 内部可以使用 Java JDBC 连接数据库。

它把原本复杂的数据库操作封装起来，然后通过 MCP 协议对外提供统一的能力。

Agent 不需要了解它内部使用 JDBC 还是 MyBatis，只需要知道它提供了什么工具、工具需要什么参数，以及如何调用。

### 4. 三者之间究竟是什么关系？

可以这样记：

| 角色 | 一句话理解 |
| --- | --- |
| Host | 管理 Agent 和整个运行环境 |
| Client | 负责连接和通信 |
| Server | 提供外部数据和功能 |

还有一个关键点：

**MCP Server 不一定部署在远程服务器上。**

它可以运行在本机，也可以部署在远程服务器。

比如：

- 本机启动的文件系统 MCP Server。
- 公司服务器部署的数据库 MCP Server。
- 云端部署的 GitHub MCP Server。

它们在逻辑上都是 MCP Server。

## 三、MCP Server 究竟能提供什么？

理解了三种角色，接下来要理解 MCP 最核心的三个概念。

一个 MCP Server 可以提供三种主要能力：

1. Tools（工具）
2. Resources（资源）
3. Prompts（提示词模板）

这三个概念非常重要，很多初学者会把它们混在一起。

### 1. Tools：工具

Tools 是最常见、也是 Agent 开发中最重要的部分。

**Tool 本质上就是一个可以被 AI 调用的函数。**

例如，你开发一个 Neo4j MCP Server，可以向外提供：

| Tool 名称 | 功能 |
| --- | --- |
| `find_road` | 根据高速公路名称查询道路 |
| `find_segments` | 根据桩号范围查询路段 |
| `find_devices` | 查询指定路段上的设备 |
| `find_route` | 查询两个节点之间的路径 |
| `get_traffic_status` | 查询道路实时交通状态 |

每个 Tool 都需要定义：

- 名称：叫什么。
- 描述：能干什么。
- 参数：需要传递什么。
- 参数类型：字符串、数字、数组等。
- 实现逻辑：具体怎么执行。
- 返回结果：执行后返回什么。

例如：

```json
{
  "name": "find_devices",
  "description": "根据高速公路和桩号范围查询管控设备",
  "inputSchema": {
    "type": "object",
    "properties": {
      "roadId": {
        "type": "string",
        "description": "高速公路编号"
      },
      "startMileage": {
        "type": "number",
        "description": "起始桩号"
      },
      "endMileage": {
        "type": "number",
        "description": "结束桩号"
      }
    },
    "required": [
      "roadId",
      "startMileage",
      "endMileage"
    ]
  }
}
```

这个 JSON 描述的不是工具的具体实现，而是告诉 AI：

> 我这里有一个叫 find_devices 的工具，你需要提供道路编号、起始桩号和结束桩号，我就能帮你查询设备。

实际执行代码可以是：

```java
public List<Device> findDevices(
    String roadId,
    double startMileage,
    double endMileage
) {
    return deviceService.findDevices(
        roadId,
        startMileage,
        endMileage
    );
}
```

这里有个容易混淆的地方：

**MCP 规定了工具的对外描述和调用协议，但并不规定工具内部必须用什么技术实现。**

内部完全可以使用：

- Java
- Python
- JDBC
- MyBatis
- Neo4j Driver
- HTTP API

这正是 MCP 的价值：屏蔽内部实现差异，统一对外接口。

官方协议通过 `tools/list` 获取工具定义，通过 `tools/call` 调用具体工具。

### 2. Resources：资源

Resources 和 Tools 的区别是什么？

先记住一句话：

**Tools 是让 AI 执行操作的，Resources 是让 AI 获取上下文数据的。**

例如你的路网系统中，有以下数据：

- 道路基础信息。
- 路网拓扑结构说明。
- 设备类型说明文档。
- 管控规则文档。
- 数据库表结构。
- 系统业务配置。

这些信息可以通过 Resources 提供给 AI。

举个例子：

你有一个数据库 MCP Server。

它同时提供：

![同一个 Server 同时提供 Tool 与 Resource](./assets/06-tool-vs-resource.png)

假设 AI 不知道设备数据存储在哪张表中。

它可以先获取数据库表结构，再根据表结构理解查询结果，之后使用查询工具。

这样 AI 就同时拥有了：

- 数据操作能力。
- 业务上下文知识。

Resources 通常以 URI 标识资源，例如：

```
database://schema
road://G25/topology
file:///docs/control-rules.md
```

这里的 URI 类似资源地址。

注意：Resources 并不意味着 AI 会自动读取所有资源。通常由 Host 决定如何发现、选择和读取资源，再将合适的内容交给模型。Resources 的核心定位是提供上下文数据，通常用于只读访问。

### 3. Prompts：提示词模板

Prompts 又是什么？

它其实就是 MCP Server 可以提供的可复用提示词模板。

例如，你的管控系统有一个常见任务：

> 根据当前交通状况，分析是否需要采取交通管控措施。

你可以在 MCP Server 中定义一个 Prompt：

```
名称：traffic_control_analysis

内容：

你是一名高速公路交通管控专家。

请根据以下信息：
1. 当前交通流量
2. 道路通行能力
3. 道路服务水平
4. 设备分布
5. 管控规则

分析当前道路运行状况，
给出合理的管控建议。
```

那么 Agent 就可以获取并使用这个模板。

Prompts 的价值在于：

- 统一业务提示词。
- 复用成熟的任务模板。
- 减少不同 Agent 的提示词重复编写。
- 让用户或应用按场景选择特定的交互模板。

理解 Tools、Resources、Prompts，可以用这个表：

| 概念 | 本质 | 主要作用 |
| --- | --- | --- |
| Tools | 函数 | 执行操作 |
| Resources | 数据资源 | 提供上下文 |
| Prompts | 提示词模板 | 指导模型如何完成任务 |

记忆方法：

- Tools：手脚。
- Resources：资料。
- Prompts：工作说明书。

## 四、MCP 底层究竟如何通信？

前面我们已经知道：

- Host 管理 Client。
- Client 连接 Server。
- Server 提供 Tools、Resources、Prompts。

但是 Client 和 Server 到底如何交流？

这里涉及两个重要概念：

1. JSON-RPC 2.0
2. Transport（传输层）

### 1. JSON-RPC 2.0 是什么？

JSON-RPC 是一种远程过程调用协议。

你可以简单理解为：

> 一方通过发送 JSON 消息，请求另一方执行某个方法，并将执行结果返回。

例如：

Client 想调用 MCP Server 的 `find_devices` 工具。

它可以发送类似这样的消息：

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "find_devices",
    "arguments": {
      "roadId": "G25",
      "startMileage": 120,
      "endMileage": 135
    }
  }
}
```

这里有几个重要字段：

| 字段 | 含义 |
| --- | --- |
| `jsonrpc` | 使用 JSON-RPC 2.0 |
| `id` | 请求编号，用于对应响应 |
| `method` | 要调用的协议方法 |
| `params` | 调用参数 |
| `name` | 具体要调用的 Tool 名称 |
| `arguments` | 传给 Tool 的参数 |

注意：这是为了理解而简化的消息示意，真实协议消息还包含协议版本和客户端能力等元数据。

Server 收到请求后，执行实际业务代码，并返回结果。

例如：

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "devices": [
      {
        "id": "D001",
        "type": "camera",
        "mileage": 125.5
      },
      {
        "id": "D002",
        "type": "sensor",
        "mileage": 130.2
      }
    ]
  }
}
```

整个过程：

![一次 tools/call 的请求与响应链路](./assets/07-jsonrpc-flow.png)

MCP 还规定了请求、响应、错误和通知等消息形式。

### 2. Transport：传输层

JSON-RPC 解决的是：

**消息应该长什么样？**

但是消息通过什么渠道传输？

这就是 Transport 解决的问题。

当前 MCP 官方文档重点介绍两种传输方式。

#### 方式一：stdio

stdio 就是标准输入和标准输出。

简单理解：

一个程序向另一个程序的标准输入发送数据，另一个程序通过标准输出返回数据。

例如：

Host 启动一个本地 MCP Server：

```bash
java -jar mysql-mcp-server.jar
```

两者之间通过 stdin 和 stdout 通信。

![stdio：通过标准输入输出与本地 MCP Server 通信](./assets/08-stdio.png)

这种方式通常用于本地 MCP Server。

例如文件系统 MCP Server、运行在本机的数据库 MCP Server。

#### 方式二：Streamable HTTP

这种方式通过 HTTP 网络进行通信。

例如：

你的 MCP Server 部署在公司服务器：

```
https://mcp.example.com/mcp
```

Agent 通过 HTTP 连接到它。

![Streamable HTTP：跨网络连接远程 MCP Server](./assets/09-streamable-http.png)

它适合远程部署和多个客户端访问，还支持通过 HTTP 机制进行身份认证。

#### 两种传输方式对比

| 对比 | stdio | Streamable HTTP |
| --- | --- | --- |
| 通信方式 | 标准输入输出 | HTTP |
| 常见部署 | 本机 | 本机或远程服务器 |
| 网络通信 | 不需要 | 通常需要 |
| 典型场景 | 本地文件、工具 | 企业业务系统、云服务 |

最关键的是：

**不论用哪种传输方式，MCP 的上层协议消息规则基本保持一致。**

因此，Client 不需要因为 Server 部署位置不同，就重新设计一套工具调用逻辑。

## 五、把所有知识串起来：一次完整的 Agent 调用过程

现在我们通过一个真实业务场景，把前面的知识全部串起来。

假设你正在开发一个高速公路智能管控 Agent。

用户提出：

> 查询 G25 高速公路 K120 到 K135 之间的摄像头，分析当前设备分布。

你的系统有一个 Neo4j MCP Server。

### 第一步：启动 MCP Server 并建立连接

Agent Host 启动或连接 Neo4j MCP Server。

Host 内部创建 MCP Client，负责与该 Server 通信。

### 第二步：发现 Server 能力

Client 通过 MCP 协议获取 Server 的能力信息。

例如：

```
Server: road-network-mcp

Tools:
  - find_road
  - find_segments
  - find_devices
  - find_route

Resources:
  - road://schema
  - road://device-types

Prompts:
  - analyze_device_distribution
```

这里要注意：

**Agent 不需要事先把每个工具的实现代码写在自己内部。它可以从 Server 获取可用工具的描述和参数定义。**

### 第三步：把 Tools 提供给大模型

Host 将可用工具定义提供给 LLM。

例如：

```
find_devices(
    roadId,
    startMileage,
    endMileage,
    deviceType
)
```

大模型看到用户的问题后，判断需要调用 `find_devices`。

注意，大模型负责决定调用哪个工具、使用什么参数，但它本身不直接执行数据库代码。

### 第四步：Client 发送调用请求

大模型产生工具调用意图：

```json
{
  "name": "find_devices",
  "arguments": {
    "roadId": "G25",
    "startMileage": 120,
    "endMileage": 135,
    "deviceType": "camera"
  }
}
```

Host 将这个工具调用交给 MCP Client。

Client 使用 MCP 协议发送请求。

### 第五步：Server 执行实际代码

Neo4j MCP Server 接收到请求。

调用内部 Java 业务逻辑：

```java
public List<Device> findDevices(
    String roadId,
    double startMileage,
    double endMileage,
    String deviceType
) {
    // 通过 Neo4j 查询符合条件的设备
    return roadGraphService.findDevices(
        roadId,
        startMileage,
        endMileage,
        deviceType
    );
}
```

最终返回设备列表。

### 第六步：大模型得到结果并继续推理

MCP Client 将结果交给 Host。

Host 再将工具结果交给 LLM。

LLM 根据结果生成：

> G25 高速公路 K120 至 K135 区间内，共查询到 8 个摄像头，分布在 K121、K123、K125 等位置……

如果还需要进一步分析，它可以继续调用其他工具。

例如调用 `find_segments`，甚至组合多个工具完成复杂任务。

这就是 Agent 的一个典型工作循环：

![Agent + MCP 的完整工作流程](./assets/10-agent-workflow.png)

这才是 MCP 在 Agent 中真正发挥作用的地方。

## 六、容易混淆的几个概念

学到这里，有几个概念需要专门区分。

### 1. Agent 和 MCP 是什么关系？

这是最重要的一个问题。

| 对比 | Agent | MCP |
| --- | --- | --- |
| 本质 | 智能应用或系统 | 通信协议 |
| 核心职责 | 理解、规划、决策、执行任务 | 连接外部能力 |
| 是否需要 LLM | 通常需要 | 不需要 |
| 是否具有自主决策能力 | 可以具有 | 没有 |
| 是否负责执行业务代码 | 可以通过工具间接完成 | 提供标准调用机制 |

可以这样理解：

- Agent 是一个会思考、会做事的智能系统。
- MCP 是 Agent 连接外部世界的一种标准方式。

Agent 不一定非要使用 MCP。

它也可以直接使用自己编写的 Java 方法、HTTP API 或其他工具调用机制。

MCP 只是让外部能力的接入和复用更加标准化。

### 2. MCP 和 Function Calling 有什么区别？

这个问题特别容易混淆。

先理解 Function Calling。

Function Calling 是大模型的一种能力：

**模型可以根据用户需求，生成符合函数定义的调用名称和参数。**

例如：

```json
{
  "name": "find_devices",
  "arguments": {
    "roadId": "G25"
  }
}
```

但注意：

模型生成这个 JSON，并不代表它已经执行了函数。

真正执行还需要 Agent 应用负责。

两者区别：

| 对比 | Function Calling | MCP |
| --- | --- | --- |
| 本质 | 模型工具调用能力 | 外部能力通信协议 |
| 解决的问题 | 模型如何表达调用意图 | AI 应用如何发现、连接和调用外部服务 |
| 是否规定 Server 架构 | 不规定 | 规定 Host、Client、Server 的交互 |
| 是否规定通信协议 | 不负责外部工具通信 | 使用 JSON-RPC 等协议消息 |
| 是否可以一起使用 | 可以 | 可以 |

它们实际上是配合工作的。

![Function Calling 与 MCP 的协作链路](./assets/11-function-calling-mcp.png)

记住：

**Function Calling 解决模型如何表达调用意图，MCP 解决应用如何标准化地接入外部工具。**

### 3. MCP 和普通 HTTP API 有什么区别？

假设你有一个业务接口：

```http
GET /api/devices?roadId=G25
```

这是一个普通 HTTP API。

如果你希望让 Agent 使用这个接口，有两种做法：

**做法 A：直接集成**

你在 Agent 中编写 HTTP 请求代码，自己处理参数、认证、返回结果。

**做法 B：封装成 MCP Server**

你编写一个 MCP Server，将 HTTP API 包装成一个 Tool：

```
Tool:
  find_devices

参数:
  roadId

内部实现:
  调用 GET /api/devices
```

此后，支持 MCP 的 Agent 就可以通过统一协议发现和调用这个工具。

两者不是竞争关系。

MCP Server 内部完全可以调用 HTTP API。

## 七、MCP 的安全性也非常重要

MCP 让 AI 可以调用外部能力，但这也意味着它可能对真实系统产生影响。

例如：

- 查询数据库：可能泄露敏感信息。
- 删除文件：可能造成数据丢失。
- 发送邮件：可能将信息发送给错误的人。
- 修改交通管控参数：可能影响真实业务。

所以不能认为使用了 MCP 就天然安全。

实际开发中应该注意：

**第一，工具权限控制。**

不要让所有 Agent 都能使用全部工具。

例如：

| Tool | 权限 |
| --- | --- |
| 查询设备 | 允许 |
| 查询道路 | 允许 |
| 修改设备配置 | 需要授权 |
| 执行交通管控 | 需要人工审批 |

**第二，参数校验。**

不能因为调用请求来自 AI，就认为参数一定正确。

Server 仍然需要校验道路编号、桩号范围、用户权限等。

**第三，最小权限原则。**

只给 MCP Server 连接业务系统所必需的权限。

例如只查询设备的 MCP Server，最好使用只读数据库账号。

**第四，重要操作需要人工确认。**

尤其是发送邮件、修改配置、执行管控等有副作用的操作。

MCP 官方架构也强调 Host 对权限、安全策略和用户授权的管理。

## 八、结合你的业务，应该怎样设计 MCP？

最后，我们把知识落到具体的技术架构上。

假设你要开发一个基于 Java、Vue、Neo4j 的高速公路智能管控 Agent。

可以考虑将 MCP Server 按业务能力拆分：

![按业务能力拆分的 MCP Server 架构](./assets/12-business-architecture.png)

这种设计有几个好处：

1. 路网查询能力可以被其他 Agent 复用。
2. 交通分析与管控执行可以独立维护。
3. 不同 MCP Server 可以使用不同技术实现。
4. 将来换一个支持 MCP 的 Agent 应用，也不需要重新实现这些业务能力。

这里还有一个设计建议：

不要简单地把整个 Neo4j 数据库暴露成一个任意 Cypher 查询工具。

更推荐暴露领域级工具，例如：

```
findSegmentsByMileage
findDevicesBySegment
findPathBetweenNodes
getRoadTopology
```

这样 AI 操作的是明确的业务能力，而不是随意拼接底层数据库语句。权限控制和参数校验也更容易实现。

## 九、最后做一次知识检查

看看下面几个问题你是否真正理解了。

**1. MCP 最核心的作用是什么？**

- A. 让大模型变得更聪明
- **B. 标准化 AI 应用与外部系统的连接和能力交换**
- C. 替代 MySQL 数据库

MCP 是连接 AI 应用与外部能力的协议，不负责提升模型本身的推理能力。

**2. MCP Host、Client、Server 的关系是什么？**

- **A. Host 管理 Client，Client 连接 Server**
- B. Server 管理 Host，Host 连接 Client
- C. 三者是完全相同的东西

Host 是宿主应用，Client 是通信组件，Server 是提供能力的程序。

**3. 下面哪个属于 MCP Tool？**

- A. 数据库表结构说明
- B. 一份业务提示词
- **C. 根据桩号查询设备的函数**

Tool 是可调用的函数；表结构可以作为 Resource，业务提示词可以作为 Prompt。

**4. Function Calling 和 MCP 的关系是什么？**

- A. 二者完全相同
- **B. Function Calling 表达工具调用意图，MCP 标准化外部工具通信**
- C. MCP 是一种大语言模型

二者可以协作，并不是互相替代的关系。

**5. 一个 MCP Server 内部可以使用什么技术？**

- A. 只能使用 Python
- B. 只能使用 JavaScript
- **C. Java、Python、HTTP API、数据库驱动等都可以**

MCP 统一的是对外协议，不限制 Server 的内部技术实现。

## 十、你应该记住的 MCP 知识体系

![MCP 核心知识地图](./assets/13-knowledge-map.png)

还有一点：MCP 协议在持续演进，阅读旧教程时可能会看到不同的初始化流程或旧版 HTTP+SSE 传输介绍。学习和开发时，应注意所使用的 SDK 与协议版本。当前官方文档介绍的传输方式是 stdio 和 Streamable HTTP。

**我建议下一步直接进入实战：用 Java 从零开发一个 MCP Server，连接 Neo4j，暴露一个 `findDevicesByMileage` 工具，再用一个 Agent Client 调用它。** 这样就能真正理解 MCP 从定义、发现到执行的完整过程。
