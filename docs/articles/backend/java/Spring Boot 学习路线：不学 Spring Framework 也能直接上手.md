---
title: "Spring Boot 学习路线：不学 Spring Framework 也能直接上手"
date: 2026-11-30 10:00:00
---

# Spring Boot 学习路线：不学 Spring Framework 也能直接上手

**可以直接学 Spring Boot，不必先把 Spring Framework 系统学一遍。** 这也是目前 Java 后端更推荐的学习方式。

但有一个前提：**Spring Boot 不是一套独立框架**，它底层依然使用 Spring 的核心能力。你不需要先学完 Spring，而是在用 Spring Boot 写代码的过程中，遇到 IOC、DI、AOP 这些概念时再回头把机制弄明白。

下面这份清单以**实际项目开发**为导向，按知识依赖关系从基础排到进阶，共 **9 个模块、106 个知识点**。

---

## 一、先说结论

::: tip 核心结论
可以不学 Spring Framework，但要"带着问题学"：遇到 **IOC、DI、Bean、代理对象、AOP** 时停下来弄懂它，而不是绕过去。
:::

| 学习路径 | 评价 |
| --- | --- |
| 先系统学 Spring Framework，再学 Spring Boot | 周期长、缺少正反馈，容易卡在 XML 配置和源码里 |
| **直接学 Spring Boot，按需补 Spring 核心** | 边做项目边理解，重点只放在 IoC、DI、Bean、AOP、MVC 这几块 |

---

## 二、九个模块清单

九个模块按三个阶段递进：第一层（模块 1 ~ 5）能写接口，第二层（模块 6 ~ 8）能做完整业务系统，第三层（模块 9）做服务拆分。

### 1. Spring Boot 基础（14 个知识点）

**目标**：搞清楚 Spring Boot 是什么，以及一个项目是怎么跑起来的。

| 知识点 | 要点 |
| --- | --- |
| Spring Boot 是什么 | 内嵌容器 + 自动配置 + starter，省掉大量手工配置 |
| 与 Spring Framework 的关系 | Boot 是"脚手架"，核心能力仍然来自 Spring |
| 与 Spring MVC 的关系 | MVC 是 Web 层模块，Boot 只是帮你把它自动配好 |
| 项目结构 | 启动类放根包，`controller / service / mapper / entity` 分层 |
| Spring Initializr 建项目 | 勾依赖生成骨架，重点看 pom 里到底加了什么 |
| pom.xml 依赖管理 | 父 POM 统一版本，子依赖一般不写版本号 |
| starter 起步依赖 | 一个 starter = 一组配好的依赖 + 自动配置 |
| **自动配置** | 按 classpath 上的依赖决定装配什么，`@Conditional` 系列是关键 |
| **@SpringBootApplication** | 等于 `@Configuration` + `@EnableAutoConfiguration` + `@ComponentScan` |
| **SpringApplication.run()** | 建容器 → 加载配置 → 刷新容器 → 启动内嵌 Web 容器 |
| application.yml / properties | yml 层级清晰，properties 键值直白，项目里统一用一种 |
| 多环境配置 | `application-{profile}.yml` 配合 `spring.profiles.active` |
| 配置注入 | 单个值用 `@Value`，一组配置用 `@ConfigurationProperties` |
| 日志配置与级别 | SLF4J + Logback，先会按包调级别、会看日志定位问题 |

::: tip 重点
模块 1 里真正要花时间的是 **自动配置** 和 **启动流程**，其余都是查文档就能解决的配置项。
:::

### 2. Spring 核心机制（14 个知识点）

**目标**：理解"对象为什么不用自己 `new`"，以及 AOP 和事务是怎么实现的。

| 知识点 | 要点 |
| --- | --- |
| **IOC 控制反转** | 对象的创建和生命周期交给容器，你只声明需要什么 |
| **DI 依赖注入** | 容器把依赖塞进去，优先用构造器注入 |
| Bean 的概念与创建方式 | 被 Spring 管理的对象，`@Component` 或 `@Bean` 两条路 |
| @Component / @Service / @Repository / @Controller | 语义分层，便于扫描和阅读 |
| **@Bean 与 @Configuration** | 第三方类、需要手工构造的对象用 `@Bean` |
| @Autowired / @Qualifier / @Primary | 按类型注入，多候选时用 `@Qualifier`，默认实现用 `@Primary` |
| Bean 的作用域 Scope | 默认 `singleton`，无状态服务不要用 `prototype` |
| **Bean 生命周期** | 实例化 → 属性填充 → 初始化 → 使用 → 销毁 |
| Bean 的初始化与销毁 | `@PostConstruct` / `@PreDestroy` |
| **代理对象** | 调用方拿到的是增强后的替身，不是原对象 |
| JDK 动态代理与 CGLIB | 有接口走 JDK 代理，无接口用 CGLIB 生成子类 |
| **AOP 面向切面编程** | 把日志、事务、权限这类横切逻辑抽出去 |
| @Aspect / @Pointcut / @Before / @After / @Around | 切面 + 切点 + 通知，`@Around` 最灵活 |
| AOP 实际应用 | 操作日志、权限校验、审计、事务 |

::: warning 易错点
理解了"**代理对象**"，才能解释为什么事务、缓存、异步在某些场景会失效。
:::

### 3. Spring MVC 与 Web 开发（14 个知识点）

**目标**：能独立写出一套前后端能对接的 REST 接口。

| 知识点 | 要点 |
| --- | --- |
| **Spring MVC 工作原理** | 请求 → DispatcherServlet → 处理器映射 → 执行 → 结果转换 |
| **DispatcherServlet** | 前端控制器，所有 Web 请求的统一入口 |
| Controller 的作用 | 接请求、收参数、调 Service、返回结果，不写业务逻辑 |
| @RestController / @Controller | 前者 = `@Controller` + `@ResponseBody` |
| @RequestMapping / @GetMapping / @PostMapping | 用语义化注解表达请求方法与意图 |
| @PathVariable / @RequestParam / @RequestBody | 路径参数、查询参数、JSON 体，别用混 |
| @ResponseBody | 返回值直接写进响应体，不走视图解析 |
| 参数绑定与 JSON 转换 | `HttpMessageConverter` 负责序列化与反序列化 |
| DTO / VO / Entity | Entity 对应表，DTO 收输入，VO 返回输出 |
| **统一响应封装** | `Result<T>` 统一 `code / message / data` |
| **参数校验** | `@Valid` + JSR-303 注解，分组校验用 `@Validated` |
| **全局异常处理** | `@RestControllerAdvice` + `@ExceptionHandler`，一处收口 |
| 文件上传与下载 | `MultipartFile`，注意大小限制与流式写出 |
| RESTful API 设计 | 用名词表示资源，把动作交给 HTTP 方法 |

::: tip 重点
**统一响应 + 全局异常 + 参数校验**这三件套，是业务代码是否"能维护"的分水岭。
:::

### 4. 请求处理机制（8 个知识点）

**目标**：知道一个请求从进来到返回，中间经过了哪些关卡。

```mermaid
flowchart LR
    R([HTTP 请求]) --> F["Filter 过滤器"]
    F --> D["DispatcherServlet"]
    D --> I["Interceptor 拦截器"]
    I --> C["Controller"]
    C --> A["Service（AOP 增强）"]
    A --> M["Mapper / MyBatis"]
    M --> DB[("数据库")]
```

| 知识点 | 要点 |
| --- | --- |
| Servlet 基础概念 | 理解 Request / Response，Filter 就在这一层 |
| Filter 过滤器 | Servlet 规范的组件，能改写请求和响应 |
| Interceptor 拦截器 | Spring MVC 的组件，能拿到 Handler 信息 |
| Filter 与 Interceptor 的区别 | Filter 更外层、范围广；Interceptor 更贴近业务 |
| AOP、Filter、Interceptor 的区别 | AOP 作用于 Bean 方法，另两个作用于请求链路 |
| **请求执行链路** | Filter → DispatcherServlet → Interceptor → AOP → Controller |
| 跨域处理 CORS | `@CrossOrigin` 或全局 `CorsFilter` / `WebMvcConfigurer` |
| 执行顺序 | 注册顺序决定，也可用 `@Order` 控制 |

### 5. 数据库与事务（13 个知识点）

**目标**：能写出可靠的数据访问层，并且知道事务什么时候会"不生效"。

| 知识点 | 要点 |
| --- | --- |
| 整合 MySQL | 驱动 + `spring.datasource.*` |
| 整合 MyBatis | `@Mapper` / `@MapperScan`，XML 与注解两种写法 |
| Mapper 映射机制 | 接口方法 ↔ SQL，返回类型靠 `resultMap` 对齐 |
| **MyBatis-Plus 常用功能** | 单表 CRUD 免写 SQL，条件用 `LambdaQueryWrapper` |
| 分页查询 | 配好分页插件，用 `Page<T>` 承载结果 |
| 动态 SQL | `<if>` / `<foreach>` / `<where>`，不要拼字符串 |
| 连接池 HikariCP | Boot 默认连接池，关注最大连接数与超时 |
| 事务是什么 | 一组操作要么全部成功，要么全部回滚 |
| **@Transactional** | 基于 AOP 代理实现的方法级声明 |
| 事务传播行为 | 默认 `REQUIRED`，理解 `REQUIRES_NEW` 才能做独立事务 |
| 事务隔离级别 | 脏读、不可重复读、幻读的取舍 |
| **事务失效的常见原因** | 同类内部调用、非 public、异常被吞、异常类型不匹配 |
| 多数据源配置 | `@DS` 或自定义 `DataSource` + `SqlSessionFactory` |

::: warning 高频面试点
"同一个类里调用 `@Transactional` 方法为什么事务失效？"——因为调用没有经过代理对象，AOP 增强根本没生效。
:::

### 6. 项目常用功能（11 个知识点）

| 知识点 | 要点 |
| --- | --- |
| 定时任务 @Scheduled | 固定频率、固定延迟、cron；默认调度线程只有一个 |
| 异步任务 @Async | 需要 `@EnableAsync` 和独立线程池 |
| 线程池配置与使用 | 核心/最大线程、队列、拒绝策略，别用默认的 |
| 缓存 Spring Cache | `@Cacheable` / `@CachePut` / `@CacheEvict` |
| Redis 整合 | `RedisTemplate` / `StringRedisTemplate`，序列化方式要统一 |
| 消息队列基础 | 异步、解耦，先理解"生产 - 消费 - 确认" |
| 邮件发送 | `JavaMailSender` |
| 文件存储 | 本地目录 vs 对象存储，注意路径穿越 |
| **接口幂等性** | 令牌、唯一索引、状态机，防重复提交 |
| 接口限流 | 单机用令牌桶，分布式用 Redis + Lua |
| 任务调度 | Quartz / XXL-JOB 处理集群与补跑 |

### 7. 安全认证与权限（11 个知识点）

| 知识点 | 要点 |
| --- | --- |
| 认证与授权的区别 | 你是谁 vs 你能干什么 |
| HTTP Session 与 Cookie | 有状态方案，集群下要共享 |
| **JWT 的组成与原理** | `header.payload.signature`，payload 只编码不加密 |
| Spring Security 核心架构 | 一串 Filter 链 + `AuthenticationManager` |
| Security Filter Chain | 自定义安全配置的核心入口 |
| 登录认证流程 | 认证 → 发凭证 → 请求带凭证 → 过滤器校验 |
| 密码加密与 BCrypt | 用 `BCryptPasswordEncoder`，不要自己写加密 |
| 角色权限控制 | `hasRole` / `hasAuthority` 的差别 |
| 方法级权限控制 | `@PreAuthorize` 比 URL 级更细 |
| RBAC 权限模型 | 用户 - 角色 - 权限三张表 |
| 接口安全设计 | 越权校验、参数校验、限流、审计 |

### 8. 测试、部署与监控（10 个知识点）

| 知识点 | 要点 |
| --- | --- |
| Spring Boot 单元测试 | 只测一个类，依赖用 Mock |
| JUnit 5 | `@Test` / `@BeforeEach` / `@ParameterizedTest` |
| Mockito | `@Mock` / `@InjectMocks` / `when().thenReturn()` |
| Spring Boot Actuator | 暴露 health / info / metrics 端点 |
| 健康检查与应用监控 | 接指标，敏感端点不要暴露到公网 |
| Maven 打包 | `mvn clean package -DskipTests` |
| Jar 包运行 | `java -jar app.jar --spring.profiles.active=prod` |
| 外部配置与环境变量 | 命令行参数 > 环境变量 > 配置文件 |
| Docker 部署 Spring Boot | 分层构建、时区、JVM 内存参数 |
| 生产环境日志与排障 | 日志分级 + 线程栈 + 关键指标 |

### 9. 微服务进阶（11 个知识点）

| 知识点 | 要点 |
| --- | --- |
| 微服务架构思想 | 按业务边界拆分，独立部署、独立演进 |
| Spring Cloud 基础 | 解决注册、调用、网关、配置、容错五件事 |
| 服务注册与发现 | 服务启动即注册，调用方按名字寻址 |
| Nacos | 注册中心 + 配置中心二合一 |
| OpenFeign | 声明式 HTTP 客户端 |
| Spring Cloud Gateway | 统一入口，做路由、鉴权、限流 |
| 负载均衡 | 客户端负载均衡，`@LoadBalanced` |
| 服务熔断与降级 | Sentinel / Resilience4j，超时与兜底 |
| 分布式配置管理 | 配置集中管理 + 动态刷新 |
| 分布式事务基础 | Seata、本地消息表、最终一致性 |
| 链路追踪 | TraceId 贯穿，Micrometer + Zipkin |

---

## 三、哪些 Spring 知识必须理解

虽然不需要专门学 Spring Framework，但下面这些底层知识不能跳过。

| 知识 | 重要程度 | 为什么要学 |
| --- | --- | --- |
| IOC | 必须 | 理解对象如何交给 Spring 管理 |
| DI | 必须 | 理解对象之间如何建立依赖 |
| Bean | 必须 | 理解 Spring 管理的对象是什么 |
| Bean 生命周期 | 重要 | 理解对象何时创建、何时销毁 |
| 代理对象 | 必须 | 理解 AOP 和事务的前提 |
| AOP | 必须 | 理解日志、事务、权限的实现方式 |
| Spring MVC | 必须 | 理解 Web 请求处理 |
| Spring 事件机制 | 了解 | 理解应用内部事件通信 |

**学到什么程度算够？** 不需要读源码，但要能回答这 6 个问题：

1. 为什么 Spring Boot 项目里大部分业务对象不需要自己 `new`？
2. `@Autowired` 是怎么把对象注入进来的？
3. `@Bean` 和 `@Component` 有什么区别？
4. 为什么 `@Transactional` 能实现事务？
5. 为什么同一个类内部调用事务方法，事务可能失效？
6. AOP 是如何通过代理对象实现功能增强的？

::: tip 判断标准
这 6 个问题能讲清楚，Spring 这块就够用了；讲不清就说明还停在"会写注解"的阶段。
:::

---

## 四、时间怎么分配

不建议把九个模块平均用力，按产出划分优先级：

| 优先级 | 阶段 | 内容 | 验收标准 |
| --- | --- | --- | --- |
| **P0** | 第一层 | Spring Boot 基础、IOC、DI、MVC、MyBatis、事务、异常处理 | 能独立完成一套带分页、校验、统一返回的 CRUD 接口 |
| **P1** | 第二层 | JWT、Spring Security、Redis、AOP、异步任务、定时任务 | 能做出带登录鉴权、缓存、后台任务的完整系统 |
| **P2** | 第三层 | Spring Cloud、Nacos、Gateway、OpenFeign、消息队列、分布式事务 | 能把单体拆成服务并做基本治理 |

**顺序原则**：P0 没打牢之前，不要碰微服务。

---

## 五、按方向定重点

如果你的方向是 **Java + Vue**，并且涉及 **GIS、GeoJSON 路网、高速公路管控**这类业务，建议把精力放在这些地方：

| 优先级 | 技术 | 应用场景 |
| --- | --- | --- |
| 高 | Spring Boot + MyBatis-Plus | 业务接口开发 |
| 高 | **PostgreSQL / PostGIS** | GIS 空间数据存储与空间查询 |
| 高 | Spring MVC | 前后端接口交互 |
| 高 | Spring Security + JWT | 用户认证与权限管理 |
| 高 | Redis | 缓存路网与设备数据 |
| 高 | AOP + 事务 | 操作日志、业务事务 |
| 中 | WebSocket | 实时交通状态推送 |
| 中 | 异步任务 | 后台计算、任务执行 |
| 中 | 消息队列 | 交通事件异步处理 |
| 后续 | Spring Cloud | 微服务拆分与治理 |

::: tip 一句话建议
做 GIS 业务时，**PostgreSQL + PostGIS 的收益远大于提前学 Spring Cloud**，因为它直接决定你能不能把空间数据处理好。
:::

---

## 六、推荐的学习顺序

按依赖关系排，前 4 步是地基，别跳：

1. **Spring Boot 是什么、项目结构、自动配置**
2. **IOC、DI、Bean**
3. **常用注解及其背后的机制**
4. **代理对象、AOP**
5. Spring MVC、DispatcherServlet
6. Filter、Interceptor、AOP 三者的区别
7. MyBatis-Plus、数据库事务
8. 参数校验、统一异常处理、统一响应
9. JWT、Spring Security
10. Redis、异步任务、定时任务
11. Spring Boot 项目实战
12. Spring Cloud 微服务

---

## 七、最后一条建议

::: warning 不要把目标设成"记住所有注解"
要理解每个注解背后的机制。比如学 `@Transactional`，不只是知道它能开事务，还要知道它依赖**代理对象 + AOP**，以及为什么会出现"事务失效"。
:::

这样学出来的东西，才能直接用在项目里，而不是停留在"我见过这个注解"。

下一步就从第一个问题开始：**Spring Boot 到底是什么？它和 Spring、Spring MVC、Spring Framework 之间是什么关系？**

可以参考站内的 [Spring Boot 核心知识点通俗教程：自顶向下理解](<./Spring Boot 核心知识点通俗教程：自顶向下理解.md>) 一起看。
