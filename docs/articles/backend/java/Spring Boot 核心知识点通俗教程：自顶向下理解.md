---
title: "Spring Boot 核心知识点通俗教程：自顶向下理解"
date: 2026-11-29 23:23:51
---

# Spring Boot 核心知识点通俗教程：自顶向下理解

我们不从注解开始背，也不一上来就讲源码，而是按照实际开发一个 Java 后端项目的思路，从整体到局部，逐层拆解 Spring Boot。

先明确一个学习目标：

学完之后，你应该能够理解：

1. Spring Boot 到底解决了什么问题？
2. 一个 Spring Boot 项目是怎么启动的？
3. Controller、Service、Mapper 分别负责什么？
4. Spring 是怎么管理对象的？
5. 什么是 IoC、DI、AOP？
6. 常用注解分别有什么作用？
7. 一个 HTTP 请求进入后端，最终是怎么执行 SQL 并返回数据的？

---

## 一、先从整体理解 Spring Boot

### 1. Spring Boot 是什么？

先假设我们要开发一个高速公路管控系统。

前端使用 Vue，后端使用 Java，需要提供一些接口：

- 查询高速公路路段信息
- 查询设备信息
- 新增设备
- 修改设备状态
- 根据桩号查询道路信息
- 调用数据库获取数据

传统 Java Web 开发，需要自己配置很多东西，例如：

- Web 容器
- Spring 配置
- 数据库连接
- MVC 配置
- 第三方依赖
- 项目部署配置

这些配置比较繁琐。

Spring Boot 的核心目标就是：

简化 Spring 项目的开发和配置，让开发者更专注于业务代码。

可以把它理解成：Spring Boot 帮你把一个 Java 后端项目需要的基础设施提前准备好了。

### 2. Spring、Spring MVC、Spring Boot 是什么关系？

这是初学者最容易混淆的地方。

![Spring Boot](./assets/spring-boot/01-spring-boot.png)

简单理解：

| 名称 | 主要作用 |
| --- | --- |
| Spring | 管理对象、依赖注入、事务等 |
| Spring MVC | 处理 Web 请求 |
| Spring Boot | 简化 Spring 项目的配置和启动 |

比如：

- Spring 帮你管理 Service 对象。
- Spring MVC 帮你处理浏览器发送的 HTTP 请求。
- Spring Boot 帮你自动配置这些功能，让它们快速运行起来。

### 3. Spring Boot 项目的整体结构

实际项目中，经常采用这样的分层架构：

![Vue 前端](./assets/spring-boot/02-vue.png)

举个例子：

前端请求：

```http
GET /device/1001
```

后端执行：

1. Controller 接收请求。
2. Service 根据设备 ID 查询设备。
3. Mapper 执行 SQL。
4. 数据库返回设备记录。
5. Service 处理数据。
6. Controller 将结果返回给前端。

记住：Controller 负责接待，Service 负责思考，Mapper 负责查数据库。

这是理解 Spring Boot 项目的第一步。

---

## 二、Spring Boot 项目是怎么启动的？

我们先看一个最简单的启动类。

```java
@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
```

看起来只有几行代码，但背后做了很多事情。

### 1. @SpringBootApplication

这是 Spring Boot 最重要的注解之一。

它实际上组合了三个核心注解：

```java
@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan
```

分别理解：

| 注解 | 作用 |
| --- | --- |
| @SpringBootConfiguration | 声明这是一个配置类 |
| @EnableAutoConfiguration | 根据依赖和配置自动装配组件 |
| @ComponentScan | 扫描指定范围内的组件 |

最重要的是后两个。

#### @ComponentScan：扫描组件

假设你的项目结构是：

```text
com.example
├── Application.java
├── controller
│   └── DeviceController.java
├── service
│   └── DeviceService.java
└── mapper
    └── DeviceMapper.java
```

Spring Boot 默认从启动类所在包开始扫描。

它会找到标记了相关注解的类，例如：

- @Controller
- @RestController
- @Service
- @Repository
- @Component

然后把这些类交给 Spring 管理。

注意：如果你的业务类放在启动类包之外，可能扫描不到。

#### @EnableAutoConfiguration：自动配置

这是 Spring Boot 的核心能力之一。

比如项目引入了：

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>
</dependency>
```

Spring Boot 就能根据相关依赖和条件，自动配置 Web 开发需要的组件。

再比如引入数据库相关依赖，就可以自动配置数据源等基础设施。

这就是所谓的自动配置。

注意：自动配置不代表什么都不用配置，而是先提供合理的默认配置，你可以按需覆盖。

---

## 三、Spring 最核心的思想：IoC 和 DI

这一部分非常重要。

如果只记住 Spring 的一个核心思想，我建议就是：

Spring 帮我们管理对象，而不是让我们自己到处创建对象。

### 1. 先理解传统 Java 开发

假设我们有两个类：

```java
public class DeviceMapper {

    public void query() {
        System.out.println("查询数据库");
    }
}
```

```java
public class DeviceService {

    private DeviceMapper mapper = new DeviceMapper();

    public void getDevice() {
        mapper.query();
    }
}
```

这里有什么问题？

DeviceService 自己创建了 DeviceMapper：

```java
new DeviceMapper();
```

如果以后 DeviceMapper 需要更换实现，或者需要增加其他依赖，就需要自己维护对象的创建和管理。

项目复杂之后，依赖关系会越来越难维护。

### 2. 什么是 IoC？

IoC 全称：Inversion of Control，控制反转。

先看传统方式：

![Spring 容器](./assets/spring-boot/03-spring.png)

简单说：

以前是你管理对象，现在是 Spring 管理对象。

Spring 管理的对象叫做 Bean。

### 3. 什么是 DI？

DI 全称：Dependency Injection，依赖注入。

IoC 是思想，DI 是实现这种思想的一种方式。

比如：

```java
@Service
public class DeviceService {

    private final DeviceMapper deviceMapper;

    public DeviceService(DeviceMapper deviceMapper) {
        this.deviceMapper = deviceMapper;
    }

    public void getDevice() {
        deviceMapper.query();
    }
}
```

这里没有使用：

```java
new DeviceMapper();
```

而是通过构造方法接收 DeviceMapper。

Spring 发现 DeviceService 需要 DeviceMapper，就会把对应的 Bean 注入进去。

这就叫依赖注入。

#### 常见的三种注入方式

第一种：构造器注入（推荐）

```java
@Service
public class DeviceService {

    private final DeviceMapper mapper;

    public DeviceService(DeviceMapper mapper) {
        this.mapper = mapper;
    }
}
```

第二种：字段注入

```java
@Autowired
private DeviceMapper mapper;
```

第三种：Setter 注入

```java
@Autowired
public void setMapper(DeviceMapper mapper) {
    this.mapper = mapper;
}
```

一般建议优先使用构造器注入，依赖关系清晰，也方便单元测试。

### 4. 什么是 Bean？

Bean 就是交给 Spring 容器管理的对象。

比如：

```java
@Service
public class DeviceService {
}
```

Spring 扫描到这个类后，就会创建并管理对应的 Bean。

常见 Bean 注解：

| 注解 | 用途 |
| --- | --- |
| @Component | 通用组件 |
| @Controller | MVC 控制器 |
| @RestController | REST 接口控制器 |
| @Service | 业务层组件 |
| @Repository | 数据访问层组件 |
| @Bean | 在配置方法中手动声明 Bean |

注意一个容易混淆的地方：

```java
@Component
public class A {
}
```

和：

```java
@Configuration
public class Config {

    @Bean
    public A a() {
        return new A();
    }
}
```

两种方式都可以让对象成为 Spring Bean。

第一种主要通过扫描类，第二种通过配置方法创建对象。

---

## 四、Spring Boot 常用注解详解

这一部分建议重点掌握。实际写项目时，大部分注解都会反复出现。

### 1. Web 层注解：Controller

Web 层主要负责接收前端请求。

#### @RestController

表示这是一个 REST 接口控制器。

```java
@RestController
public class DeviceController {

    @GetMapping("/device")
    public String getDevice() {
        return "设备信息";
    }
}
```

当浏览器访问：

```http
GET /device
```

就会执行 `getDevice()`，并将返回值写入 HTTP 响应体。

它相当于：

```java
@Controller
@ResponseBody
```

两者区别：

| 注解 | 作用 |
| --- | --- |
| @Controller | 声明控制器，通常用于 MVC 页面处理 |
| @RestController | 声明 REST 控制器，默认将返回值作为响应数据 |

#### @RequestMapping

用于定义请求路径，可以放在类上，也可以放在方法上。

```java
@RestController
@RequestMapping("/device")
public class DeviceController {

    @RequestMapping("/list")
    public String list() {
        return "设备列表";
    }
}
```

请求地址：

```http
/device/list
```

#### @GetMapping

处理 GET 请求，通常用于查询。

```java
@GetMapping("/detail")
public String detail() {
    return "设备详情";
}
```

#### @PostMapping

处理 POST 请求，通常用于新增数据。

```java
@PostMapping("/add")
public String add() {
    return "新增成功";
}
```

#### @PutMapping

处理 PUT 请求，通常用于更新数据。

```java
@PutMapping("/update")
public String update() {
    return "修改成功";
}
```

#### @DeleteMapping

处理 DELETE 请求，通常用于删除数据。

```java
@DeleteMapping("/delete/{id}")
public String delete(@PathVariable Long id) {
    return "删除设备：" + id;
}
```

这几个注解在日常开发中非常常见。

### 2. 请求参数注解

前端向后端传递参数，有不同的方式。

#### @PathVariable：获取路径参数

请求：

```http
GET /device/1001
```

代码：

```java
@GetMapping("/{id}")
public String detail(@PathVariable Long id) {
    return "设备ID：" + id;
}
```

这里的 `1001` 就会被绑定到 id。

#### @RequestParam：获取 URL 查询参数

请求：

```http
GET /device?id=1001&name=摄像头
```

代码：

```java
@GetMapping("/search")
public String search(
    @RequestParam Long id,
    @RequestParam String name
) {
    return id + "-" + name;
}
```

也可以设置默认值：

```java
@RequestParam(defaultValue = "1") Integer page
```

#### @RequestBody：获取 JSON 请求体

比如前端发送：

```json
{
  "name": "摄像头",
  "type": "VIDEO",
  "status": 1
}
```

后端：

```java
@PostMapping("/add")
public String add(@RequestBody Device device) {
    return device.getName();
}
```

Spring 会自动把 JSON 转换成 Java 对象。

#### 三者区别

| 注解 | 参数来自哪里 | 示例 |
| --- | --- | --- |
| @PathVariable | URL 路径 | `/device/1001` |
| @RequestParam | URL 查询参数 | `?id=1001` |
| @RequestBody | HTTP 请求体 | JSON 对象 |

> **一个记忆方法**
>
> Path：路径里面取参数。
>
> Param：问号后面取参数。
>
> Body：请求体里面取参数。

### 3. 业务层注解：Service

#### @Service

声明一个业务层 Bean。

```java
@Service
public class DeviceService {

    public String getDevice() {
        return "查询设备";
    }
}
```

Controller 通过依赖注入使用它：

```java
@RestController
@RequestMapping("/device")
public class DeviceController {

    private final DeviceService service;

    public DeviceController(DeviceService service) {
        this.service = service;
    }

    @GetMapping("/detail")
    public String detail() {
        return service.getDevice();
    }
}
```

注意：@Service 本身不会自动帮你实现业务逻辑，它主要是告诉 Spring：这个类需要由容器管理。

### 4. 数据库层注解：Mapper

如果你使用 MyBatis，常见的是：

#### @Mapper

声明这是一个 MyBatis Mapper 接口。

```java
@Mapper
public interface DeviceMapper {

    @Select("SELECT * FROM device WHERE id = #{id}")
    Device findById(Long id);
}
```

这里没有写实现类，为什么可以调用？

因为 MyBatis 会在运行时生成代理对象，实现 SQL 执行逻辑。

#### @Select

查询 SQL。

```java
@Select("SELECT * FROM device WHERE id = #{id}")
Device findById(Long id);
```

#### @Insert

新增 SQL。

```java
@Insert("INSERT INTO device(name) VALUES(#{name})")
int insert(String name);
```

#### @Update

修改 SQL。

```java
@Update("UPDATE device SET status = #{status} WHERE id = #{id}")
int update(Long id, Integer status);
```

#### @Delete

删除 SQL。

```java
@Delete("DELETE FROM device WHERE id = #{id}")
int delete(Long id);
```

如果使用 MyBatis-Plus，还会经常看到：

| 注解 | 作用 |
| --- | --- |
| @TableName | 指定数据库表名 |
| @TableId | 指定主键 |
| @TableField | 指定字段映射 |
| @MapperScan | 批量扫描 Mapper 接口 |

### 5. 依赖注入注解

| 注解 | 作用 |
| --- | --- |
| @Autowired | 自动注入 Bean |
| @Qualifier | 指定注入哪个 Bean |
| @Resource | 按名称等规则注入 Bean |
| @Primary | 多个候选 Bean 中优先选择它 |
| @Lazy | 延迟初始化 Bean |

例如有两个实现类：

```java
public interface MessageService {
    void send();
}
```

```java
@Service("emailService")
public class EmailService implements MessageService {
    public void send() {}
}
```

```java
@Service("smsService")
public class SmsService implements MessageService {
    public void send() {}
}
```

那么：

```java
@Autowired
@Qualifier("emailService")
private MessageService messageService;
```

就可以指定使用 EmailService。

### 6. 配置类注解

#### @Configuration

声明配置类。

```java
@Configuration
public class AppConfig {
}
```

#### @Bean

手动向 Spring 容器注册对象。

```java
@Configuration
public class AppConfig {

    @Bean
    public RestTemplate restTemplate() {
        return new RestTemplate();
    }
}
```

之后其他 Bean 就可以注入 RestTemplate 使用。

#### @Value

读取配置文件中的属性。

`application.yml`：

```yaml
server:
  port: 8081

app:
  name: highway-system
```

Java：

```java
@Value("${app.name}")
private String appName;
```

就能得到 `highway-system`。

#### @ConfigurationProperties

当配置项比较多时，推荐使用它。

```yaml
app:
  name: highway-system
  version: 1.0
  enabled: true
```

```java
@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String name;
    private String version;
    private Boolean enabled;

    // getter 和 setter
}
```

它可以把一组配置自动绑定到 Java 对象上。

---

## 五、Spring Boot 的另一个核心：AOP

AOP 全称：Aspect Oriented Programming，面向切面编程。

这个概念一开始可能比较抽象，我们用实际项目举例。

假设你有 100 个业务方法：

```java
addDevice();
updateDevice();
deleteDevice();
getDevice();
...
```

现在要求所有方法都需要记录日志。

如果每个方法都写：

```java
System.out.println("开始执行");
```

```java
System.out.println("执行结束");
```

会怎么样？

代码重复，而且以后修改日志逻辑，需要改动大量业务代码。

AOP 就是为了解决这种横切关注点的问题。

### 1. AOP 的思想

![业务方法](./assets/spring-boot/04-figure.png)

AOP 可以在不修改业务代码的情况下，在指定位置插入额外逻辑。

### 2. 常见 AOP 注解

| 注解 | 执行时机 |
| --- | --- |
| @Aspect | 声明切面类 |
| @Before | 方法执行之前 |
| @After | 方法执行之后，无论是否正常结束 |
| @AfterReturning | 方法正常返回之后 |
| @AfterThrowing | 方法抛出异常之后 |
| @Around | 环绕方法执行，可以控制执行过程 |

简单例子：

```java
@Aspect
@Component
public class LogAspect {

    @Before("execution(* com.example.service.*.*(..))")
    public void before() {
        System.out.println("业务方法开始执行");
    }
}
```

这个例子表示：在指定 Service 包下面的方法执行之前，先输出日志。

实际项目中，AOP 经常用于：

- 操作日志
- 接口耗时统计
- 权限校验
- 统一审计
- 方法执行监控

---

## 六、事务管理：@Transactional

数据库操作经常涉及多个 SQL。

比如新增一个管控方案：

1. 新增方案主表。
2. 新增方案对应的路段。
3. 新增方案对应的设备。
4. 更新设备状态。

如果第三步失败了，前两步已经成功，会造成数据不一致。

怎么办？

使用数据库事务。

### 1. 什么是事务？

事务可以理解为一组操作，要么全部成功，要么按照事务规则回滚。

它有四个基本特性，也就是 ACID：

| 特性 | 通俗理解 |
| --- | --- |
| Atomicity 原子性 | 要么全部成功，要么全部失败 |
| Consistency 一致性 | 数据满足约束和规则 |
| Isolation 隔离性 | 并发事务之间相互隔离 |
| Durability 持久性 | 提交后数据持久保存 |

### 2. @Transactional 怎么用？

```java
@Service
public class PlanService {

    @Transactional(rollbackFor = Exception.class)
    public void createPlan() {

        // 1. 新增方案
        // 2. 新增路段
        // 3. 新增设备
        // 4. 更新设备状态
    }
}
```

如果方法执行过程中出现符合回滚规则的异常，事务就会回滚。

这里需要注意：

- 默认情况下，Spring 对 RuntimeException 和 Error 回滚。
- checked exception 默认不一定回滚，所以常见写法是 rollbackFor = Exception.class。
- 默认事务传播行为是 REQUIRED。
- 通常需要通过 Spring 代理对象调用事务方法，自己在类内部直接调用另一个 @Transactional 方法，可能不会触发代理事务。
- 数据库和事务管理器也必须正确配置。

事务是实际项目中非常重要的知识点，不能只会加注解。

---

## 七、Spring Boot 的请求处理流程

现在我们把前面的知识串联起来。

假设 Vue 前端发起一个请求：

```http
GET /device/1001
```

后端完整执行过程是什么？

![Tomcat 接收请求](./assets/spring-boot/05-tomcat.png)

这就是一个典型的 Spring Boot 请求生命周期。

### 一个完整代码示例

假设我们要查询高速公路设备。

1. Entity：数据库实体

```java
public class Device {

    private Long id;

    private String name;

    private Integer status;

    // getter、setter
}
```

2. Mapper：数据库访问

```java
@Mapper
public interface DeviceMapper {

    @Select("SELECT * FROM device WHERE id = #{id}")
    Device findById(Long id);
}
```

3. Service：业务逻辑

```java
@Service
public class DeviceService {

    private final DeviceMapper mapper;

    public DeviceService(DeviceMapper mapper) {
        this.mapper = mapper;
    }

    public Device getDevice(Long id) {

        Device device = mapper.findById(id);

        if (device == null) {
            throw new RuntimeException("设备不存在");
        }

        return device;
    }
}
```

4. Controller：接口

```java
@RestController
@RequestMapping("/device")
public class DeviceController {

    private final DeviceService service;

    public DeviceController(DeviceService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    public Device detail(@PathVariable Long id) {
        return service.getDevice(id);
    }
}
```

现在访问：

```http
GET http://localhost:8080/device/1001
```

如果设备存在，返回类似：

```json
{
  "id": 1001,
  "name": "摄像头",
  "status": 1
}
```

你会发现，Spring Boot 并没有什么神秘的地方。

本质上还是普通 Java 类，只不过 Spring 帮我们管理对象、处理请求、注入依赖和完成各种基础工作。

---

## 八、配置文件：application.yml

Spring Boot 项目里还有一个非常重要的文件：

`application.yml`

它负责管理项目的各种配置。

例如：

```yaml
server:
  port: 8080

spring:
  application:
    name: highway-system

  datasource:
    url: jdbc:postgresql://localhost:5432/highway
    username: postgres
    password: 123456
    driver-class-name: org.postgresql.Driver
```

这里主要配置了：

- 项目端口
- 项目名称
- 数据库地址
- 数据库用户名
- 数据库密码

为什么不直接把这些写在 Java 代码里面？

因为开发、测试、生产环境的配置可能不一样。

### 1. 多环境配置

例如：

```text
application.yml
application-dev.yml
application-test.yml
application-prod.yml
```

分别对应：

| 文件 | 环境 |
| --- | --- |
| application-dev.yml | 开发环境 |
| application-test.yml | 测试环境 |
| application-prod.yml | 生产环境 |

在主配置文件中：

```yaml
spring:
  profiles:
    active: dev
```

就会激活开发环境配置。

生产环境部署时，可以切换为：

```yaml
spring:
  profiles:
    active: prod
```

实际项目中，数据库密码等敏感信息建议通过环境变量或安全配置管理，不要直接提交到代码仓库。

### 2. @Profile

有时不同环境需要使用不同的 Bean。

```java
@Component
@Profile("dev")
public class DevDataService {
}
```

```java
@Component
@Profile("prod")
public class ProdDataService {
}
```

开发环境激活 dev，就使用 DevDataService；生产环境激活 prod，就使用 ProdDataService。

---

## 九、其他实际开发中非常重要的注解

前面已经介绍了基础注解，这里再补充一批常用的。

### 1. 参数校验

假设前端传入新增设备的数据：

```json
{
  "name": "",
  "status": 1
}
```

设备名称不能为空，怎么校验？

使用 Bean Validation。

```java
public class DeviceDTO {

    @NotBlank(message = "设备名称不能为空")
    private String name;

    @NotNull(message = "设备状态不能为空")
    private Integer status;
}
```

Controller：

```java
@PostMapping("/add")
public String add(@Valid @RequestBody DeviceDTO dto) {
    return "新增成功";
}
```

常见校验注解：

| 注解 | 作用 |
| --- | --- |
| @NotNull | 不能为 null |
| @NotBlank | 字符串不能为 null、空字符串或纯空白 |
| @NotEmpty | 集合、字符串等不能为 null 或空 |
| @Size | 长度或集合大小限制 |
| @Min | 最小值 |
| @Max | 最大值 |
| @Pattern | 正则表达式校验 |
| @Email | 邮箱格式校验 |
| @Valid | 触发对象校验 |
| @Validated | Spring 提供的校验入口，支持分组校验等 |

注意：使用这些校验注解通常还需要引入 `spring-boot-starter-validation`。

### 2. 统一异常处理

如果每个 Controller 都自己处理异常，会产生大量重复代码。

可以使用：

#### @RestControllerAdvice

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(Exception.class)
    public String handleException(Exception e) {
        return e.getMessage();
    }
}
```

这里：

- @RestControllerAdvice：全局处理 REST 控制器异常。
- @ExceptionHandler：指定处理哪种异常。

实际项目中通常会返回统一结构，例如：

```json
{
  "code": 500,
  "message": "设备不存在",
  "data": null
}
```

这样前端就可以统一处理错误。

### 3. Lombok 注解

Lombok 可以减少 Java 中大量重复代码。

例如：

```java
@Data
public class Device {

    private Long id;

    private String name;
}
```

@Data 自动生成常见的 getter、setter、toString、equals、hashCode 等方法。

常用注解：

| 注解 | 作用 |
| --- | --- |
| @Data | 生成常见数据方法 |
| @Getter | 生成 getter |
| @Setter | 生成 setter |
| @NoArgsConstructor | 无参构造函数 |
| @AllArgsConstructor | 全参构造函数 |
| @Builder | 建造者模式 |
| @Slf4j | 自动生成日志对象 |

比如：

```java
@Slf4j
@Service
public class DeviceService {

    public void test() {
        log.info("开始查询设备");
        log.error("查询设备失败");
    }
}
```

### 4. 其他常见注解

| 注解 | 作用 |
| --- | --- |
| @Async | 异步执行方法 |
| @Scheduled | 定时任务 |
| @EnableScheduling | 开启定时任务 |
| @Cacheable | 缓存方法结果 |
| @CacheEvict | 清除缓存 |
| @EnableCaching | 开启缓存支持 |
| @CrossOrigin | 配置跨域访问 |
| @ConditionalOnProperty | 根据配置属性决定是否装配 Bean |
| @ConditionalOnMissingBean | 容器中没有指定 Bean 时才装配 |

例如定时任务：

```java
@EnableScheduling
@SpringBootApplication
public class Application {
}
```

```java
@Component
public class DeviceTask {

    @Scheduled(fixedRate = 60000)
    public void refresh() {
        System.out.println("每隔一段时间刷新设备状态");
    }
}
```

这里的 `fixedRate = 60000` 表示按照固定频率每 60 秒触发一次。

---

## 十、Spring Boot 常见注解速查表

把前面的内容汇总一下。这张表建议收藏，日常开发经常需要查阅。

| 注解 | 所属领域 | 核心作用 |
| --- | --- | --- |
| @SpringBootApplication | 启动 | Spring Boot 启动入口 |
| @ComponentScan | 容器 | 扫描组件 |
| @Component | 容器 | 注册普通 Bean |
| @Configuration | 配置 | 声明配置类 |
| @Bean | 配置 | 手动注册 Bean |
| @Service | 业务层 | 注册业务 Bean |
| @Controller | Web | MVC 控制器 |
| @RestController | Web | REST 接口控制器 |
| @RequestMapping | Web | 映射请求路径 |
| @GetMapping | Web | 处理 GET 请求 |
| @PostMapping | Web | 处理 POST 请求 |
| @PutMapping | Web | 处理 PUT 请求 |
| @DeleteMapping | Web | 处理 DELETE 请求 |
| @PathVariable | Web | 获取路径参数 |
| @RequestParam | Web | 获取 URL 参数 |
| @RequestBody | Web | 获取 JSON 请求体 |
| @Autowired | IoC | 自动注入 |
| @Qualifier | IoC | 指定 Bean |
| @Primary | IoC | 优先选择 Bean |
| @Value | 配置 | 获取配置属性 |
| @ConfigurationProperties | 配置 | 批量绑定配置 |
| @Transactional | 事务 | 管理数据库事务 |
| @Aspect | AOP | 声明切面 |
| @Before | AOP | 前置通知 |
| @Around | AOP | 环绕通知 |
| @Mapper | MyBatis | 声明 Mapper |
| @Select | MyBatis | 查询 SQL |
| @Insert | MyBatis | 新增 SQL |
| @Update | MyBatis | 修改 SQL |
| @Delete | MyBatis | 删除 SQL |
| @Valid | 校验 | 参数校验 |
| @RestControllerAdvice | 异常 | 全局异常处理 |
| @ExceptionHandler | 异常 | 异常处理方法 |
| @Profile | 配置 | 环境区分 |
| @Async | 异步 | 异步执行 |
| @Scheduled | 定时任务 | 定时执行 |
| @Cacheable | 缓存 | 缓存查询结果 |

---

## 十一、Spring Boot 项目应该怎么组织？

以一个高速公路管控系统为例，我建议采用这样的结构：

```text
com.highway
│
├── HighwayApplication.java
│
├── controller
│   ├── DeviceController.java
│   └── RoadController.java
│
├── service
│   ├── DeviceService.java
│   └── RoadService.java
│
├── service/impl
│   ├── DeviceServiceImpl.java
│   └── RoadServiceImpl.java
│
├── mapper
│   ├── DeviceMapper.java
│   └── RoadMapper.java
│
├── entity
│   ├── Device.java
│   └── Road.java
│
├── dto
│   └── DeviceDTO.java
│
├── vo
│   └── DeviceVO.java
│
├── config
│   └── WebConfig.java
│
├── exception
│   └── GlobalExceptionHandler.java
│
└── common
    └── Result.java
```

这里补充三个容易遇到的概念：

| 名称 | 含义 |
| --- | --- |
| Entity | 数据库实体，描述数据库表 |
| DTO | 数据传输对象，通常用于接收前端参数 |
| VO | 视图对象，通常用于返回前端数据 |

为什么要分开？

因为数据库结构不一定等于前端需要的数据结构。

例如数据库中的设备表有 20 个字段，但前端只需要设备名称、位置、状态，那么就可以用 VO 控制返回内容。

---

## 十二、Spring Boot 应该按照什么顺序学习？

我建议不要一开始就陷入各种注解的记忆中。

真正重要的是理解底层思想和它们之间的关系。

![Spring Boot 学习路线](./assets/spring-boot/06-spring-boot.png)

## 十三、学完后一定要理解的 5 个问题

我给你留几个问题，可以检查是否真正理解了 Spring Boot。

![5 / 5 分](./assets/spring-boot/07-5-5.png)

最后给你一个学习建议：

结合你之前学习的 Java 微服务、Docker、Nginx、Redis、PostgreSQL，我建议把 Spring Boot 作为 Java 后端的基础核心来学。

尤其要搞懂三个问题：

1. IoC / DI： 为什么对象不用自己 new，Spring 就能帮你管理？
2. AOP： 为什么不修改业务代码，就能实现日志、事务等功能？
3. Spring MVC： 一个 HTTP 请求究竟是怎么找到 Controller 并执行的？

这三个问题真正理解了，Spring Boot 就算入门了。

接下来可以通过每天一个知识点和一个小代码练习，把这些概念逐步吃透。

如果你愿意，我可以从明天开始每天给你一道 Spring Boot 实战练习题，附带答案和原理讲解。

---

如果你愿意，我可以：

- 继续讲解事务管理和@Transactional注解
- 解释Spring Boot中自动配置的实现机制
- 进一步深入理解Spring容器和Bean生命周期
