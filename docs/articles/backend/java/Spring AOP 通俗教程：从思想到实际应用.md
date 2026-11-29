---
title: "Spring AOP 通俗教程：从思想到实际应用"
date: 2026-11-29 16:45:22
---

# Spring AOP 通俗教程：从思想到实际应用

前面我们已经学习了 Spring 的 IoC、DI 和代理对象。

现在学习 AOP，就可以把这几个知识点串起来了。

先记住一句话：

AOP 就是把多个业务方法中重复出现的公共功能抽取出来，统一处理，而不需要在每个业务方法中重复编写。

例如，你正在开发一个高速公路管控系统：

- 新增设备需要记录操作日志。
- 修改设备需要记录操作日志。
- 删除设备需要记录操作日志。
- 查询设备需要统计接口耗时。
- 修改管控方案需要开启事务。
- 执行某些操作需要权限检查。

这些功能有一个共同点：它们不是某一个业务方法独有的，而是横跨多个业务方法的。

这就是 AOP 要解决的问题。

## 一、先理解为什么需要 AOP

假设我们有三个业务方法。

```java
@Service
public class DeviceService {

    public void addDevice() {
        System.out.println("记录日志");
        System.out.println("新增设备");
        System.out.println("记录执行结束");
    }

    public void updateDevice() {
        System.out.println("记录日志");
        System.out.println("修改设备");
        System.out.println("记录执行结束");
    }

    public void deleteDevice() {
        System.out.println("记录日志");
        System.out.println("删除设备");
        System.out.println("记录执行结束");
    }
}
```

有什么问题？

三个方法都有重复代码：

```java
System.out.println("记录日志");
System.out.println("记录执行结束");
```

如果有 100 个业务方法呢？

如果日志格式需要修改呢？

如果以后还需要增加权限校验呢？

这就是典型的代码重复问题。

### 1. 不使用 AOP

![每个业务方法都要自己处理公共功能](./assets/spring-aop/01-figure.png)

### 2. 使用 AOP

我们把日志功能单独抽出来：

![日志切面 LogAspect](./assets/spring-aop/02-logaspect.png)

这样，业务代码就干净了。

```java
@Service
public class DeviceService {

    public void addDevice() {
        System.out.println("新增设备");
    }

    public void updateDevice() {
        System.out.println("修改设备");
    }

    public void deleteDevice() {
        System.out.println("删除设备");
    }
}
```

日志由 AOP 统一完成。

---

## 二、AOP 的核心概念

AOP 中有几个专业名词，必须理解。

| 概念 | 英文 | 通俗解释 |
| --- | --- | --- |
| 切面 | Aspect | 公共功能的集合，例如日志 |
| 连接点 | Join Point | 可以被增强的位置，例如方法执行 |
| 切入点 | Pointcut | 选择哪些位置需要增强 |
| 通知 | Advice | 在什么时机执行增强代码 |
| 目标对象 | Target | 真正执行业务的对象 |
| 代理对象 | Proxy | 负责拦截调用、执行增强的对象 |
| 织入 | Weaving | 把增强逻辑应用到目标对象的过程 |

我们通过一个例子理解。

假设有 100 个 Service 方法，但我们只想给设备管理相关方法增加日志。

```text
Service
│
├── DeviceService
│   ├── addDevice()       ← 需要日志
│   ├── updateDevice()    ← 需要日志
│   └── deleteDevice()    ← 需要日志
│
├── RoadService
│   ├── addRoad()         ← 不需要日志
│   └── queryRoad()       ← 不需要日志
│
└── UserService
    └── login()           ← 不需要日志
```

这里：

- Aspect：日志切面。
- Join Point：这些可以被增强的方法执行位置。
- Pointcut：筛选 DeviceService 中的方法。
- Advice：具体执行的日志代码。
- Target：DeviceService 真实对象。
- Proxy：Spring 创建的代理对象。
- Weaving：把日志增强逻辑应用到目标方法上。

最容易混淆的是：

切入点决定增强谁，通知决定怎么增强。

---

## 三、AOP 最重要的五种通知

通知就是：增强逻辑在什么时候执行。

Spring AOP 最常用的五种通知如下：

| 注解 | 执行时机 | 典型用途 |
| --- | --- | --- |
| @Before | 方法执行之前 | 权限检查、记录开始日志 |
| @After | 方法执行之后 | 资源清理 |
| @AfterReturning | 方法正常返回之后 | 记录返回结果 |
| @AfterThrowing | 方法抛出异常之后 | 异常日志 |
| @Around | 环绕整个方法执行 | 耗时统计、统一增强 |

我们用一个设备查询方法来演示。

### 1. @Before：前置通知

```java
@Before("execution(* com.example.service.*.*(..))")
public void before() {
    System.out.println("方法执行之前");
}
```

在目标方法执行之前执行。

### 2. @After：后置通知

```java
@After("execution(* com.example.service.*.*(..))")
public void after() {
    System.out.println("方法执行之后");
}
```

无论方法正常结束还是抛出异常，都会执行。

### 3. @AfterReturning：返回通知

```java
@AfterReturning(
    pointcut = "execution(* com.example.service.*.*(..))",
    returning = "result"
)
public void afterReturning(Object result) {
    System.out.println("返回结果：" + result);
}
```

只有方法正常返回后才执行。

### 4. @AfterThrowing：异常通知

```java
@AfterThrowing(
    pointcut = "execution(* com.example.service.*.*(..))",
    throwing = "e"
)
public void afterThrowing(Exception e) {
    System.out.println("发生异常：" + e.getMessage());
}
```

方法抛出匹配的异常时执行。

### 5. @Around：环绕通知

这个最重要，也是最灵活的通知。

```java
@Around("execution(* com.example.service.*.*(..))")
public Object around(ProceedingJoinPoint joinPoint) throws Throwable {

    System.out.println("方法开始");

    Object result = joinPoint.proceed();

    System.out.println("方法结束");

    return result;
}
```

这里最重要的是：

```java
joinPoint.proceed();
```

它的作用是：继续执行目标方法。

如果不调用它，目标方法通常就不会执行。

而且你可以在执行前后增加逻辑，获取参数、返回值、执行时间，甚至处理异常。

因此，实际开发中，日志、性能统计等功能经常使用 @Around。

---

## 四、切入点表达式：到底增强哪些方法？

这是 AOP 实际开发中最需要掌握的语法。

前面出现过：

```java
execution(* com.example.service.*.*(..))
```

它是什么意思？

我们拆开来看：

```text
execution(
    *                       返回值类型
    com.example.service.*   包名
    .*                      类名和方法名
    (..)                    参数
)
```

完整理解：

匹配 com.example.service 包下任意类的任意方法，不限制参数。

### 1. 常用切入点表达式

| 表达式 | 含义 |
| --- | --- |
| `execution(* com.example.service.*.*(..))` | service 包下所有类的所有方法 |
| `execution(* com.example.service.DeviceService.*(..))` | DeviceService 所有方法 |
| `execution(public * *(..))` | 所有 public 方法 |
| `execution(* *.add*(..))` | 方法名以 add 开头的方法 |
| `execution(* *..service..*.*(..))` | service 及其子包中的类的方法 |

注意：

- 第一个 *：任意返回类型。
- ..：匹配任意数量的参数，或者包路径中的任意层级，具体取决于所在位置。
- *：匹配一个名称片段。

### 2. 使用 @Pointcut 抽取切入点

如果多个通知都使用同一个表达式，每次都写很麻烦。

可以使用 @Pointcut：

```java
@Aspect
@Component
public class LogAspect {

    @Pointcut("execution(* com.example.service.*.*(..))")
    public void servicePointcut() {
    }

    @Before("servicePointcut()")
    public void before() {
        System.out.println("方法开始");
    }

    @After("servicePointcut()")
    public void after() {
        System.out.println("方法结束");
    }
}
```

这里：

```java
@Pointcut(...)
public void servicePointcut() {}
```

相当于给切入点表达式起了一个名字。

以后其他通知可以直接引用它。

### 3. 通过注解选择增强目标

实际项目中，我更推荐这种方式。

例如，只希望某些方法记录操作日志，而不是所有 Service 方法都记录。

先自定义一个注解：

```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface OperationLog {

    String value() default "";
}
```

然后在业务方法上使用：

```java
@Service
public class DeviceService {

    @OperationLog("修改设备状态")
    public void updateDevice() {
        System.out.println("修改设备状态");
    }

    public void queryDevice() {
        System.out.println("查询设备");
    }
}
```

AOP 切面：

```java
@Aspect
@Component
public class LogAspect {

    @Around("@annotation(operationLog)")
    public Object around(
            ProceedingJoinPoint joinPoint,
            OperationLog operationLog) throws Throwable {

        System.out.println("操作：" + operationLog.value());

        Object result = joinPoint.proceed();

        System.out.println("操作完成");

        return result;
    }
}
```

这样只有标记了 `@OperationLog` 的方法才会被增强。

这在高速公路管控系统中很实用：

- 修改设备状态：记录日志。
- 新增管控方案：记录日志。
- 删除管控方案：记录日志。
- 普通查询：不记录操作日志。

---

## 五、一个完整的 Spring Boot AOP 实战

现在我们把前面的知识组合起来，写一个真正可以用于项目的接口耗时统计功能。

目标：

每次调用 Service 方法，都自动统计执行时间。

### 1. 添加依赖

如果使用 Spring Boot，可以引入：

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-aop</artifactId>
</dependency>
```

### 2. 创建业务类

```java
@Service
public class DeviceService {

    public String getDevice() throws InterruptedException {

        Thread.sleep(500);

        return "高速公路摄像头";
    }
}
```

### 3. 创建 AOP 切面

```java
@Aspect
@Component
@Slf4j
public class TimeAspect {

    @Around("execution(* com.example.service.*.*(..))")
    public Object calculateTime(
            ProceedingJoinPoint joinPoint) throws Throwable {

        // 记录开始时间
        long start = System.currentTimeMillis();

        try {

            // 执行真正的业务方法
            return joinPoint.proceed();

        } finally {

            // 记录结束时间
            long end = System.currentTimeMillis();

            // 获取方法名称
            String methodName =
                    joinPoint.getSignature().getName();

            log.info(
                "方法：{}，耗时：{}ms",
                methodName,
                end - start
            );
        }
    }
}
```

这里有几个重要知识点：

第一：@Aspect

表示这是一个 AOP 切面类。

第二：@Component

把切面交给 Spring 容器管理。

第三：@Around

表示环绕通知。

第四：joinPoint.proceed()

真正执行目标方法。

第五：finally

不管目标方法正常返回还是抛出异常，都统计耗时。

### 4. 调用业务方法

```java
@RestController
public class DeviceController {

    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping("/device")
    public String getDevice() throws InterruptedException {
        return deviceService.getDevice();
    }
}
```

访问：

```http
GET http://localhost:8080/device
```

控制台输出类似：

```text
方法：getDevice，耗时：501ms
```

你看，DeviceService 完全不需要知道 AOP 的存在。

它只负责业务，统计耗时的事情交给 AOP。

这就是 AOP 最有价值的地方。

---

## 六、AOP 和代理对象是怎么配合的？

这是你前面学习代理对象时留下的关键问题。

我们把完整调用流程串起来：

![Controller](./assets/spring-aop/03-controller.png)

整个过程可以用一句话概括：

1. Spring 创建真实对象。
2. Spring 根据 AOP 配置创建代理对象。
3. Controller 注入代理对象。
4. Controller 调用代理对象。
5. 代理对象执行通知。
6. 代理对象通过 proceed() 调用真实对象。
7. 返回结果，执行后续通知逻辑。

注意：这是便于理解的典型流程，Spring 内部还涉及 Bean 后处理器、代理工厂和方法拦截器等机制。

---

## 七、AOP 有哪些使用限制？

AOP 很方便，但不是任何方法都能随便增强。

这里有几个坑需要知道。

### 1. 同一个类内部调用，可能绕过代理

例如：

```java
@Service
public class DeviceService {

    public void update() {
        this.save();
    }

    @Transactional
    public void save() {
        // 数据库操作
    }
}
```

`this.save()` 是真实对象内部直接调用，没有经过代理对象。

因此，save 上的事务增强通常不会触发。

这不仅是事务的问题，普通 Spring AOP 通知也存在类似问题。

### 2. private 方法不能通过 Spring 代理正常增强

Spring AOP 基于代理机制：

- JDK 代理通过接口方法进行拦截。
- CGLIB 通过子类重写方法进行拦截。

private 方法无法被子类重写，也不能通过接口暴露，因此不能作为普通 Spring AOP 的代理增强目标。

### 3. final 方法和 final 类的问题

- CGLIB 不能继承 final 类。
- CGLIB 不能重写 final 方法。
- JDK 代理则是通过接口代理，不要求目标类本身可继承。

### 4. 不是所有 Java 对象都能被 Spring AOP 管理

例如：

```java
DeviceService service = new DeviceService();
```

你自己通过 `new` 创建的对象，不会自动享受到 Spring 容器提供的 AOP 增强。

通常需要使用 Spring 容器管理的 Bean，并通过代理对象调用。

---

## 八、AOP、Filter、Interceptor 有什么区别？

这是 Java Web 开发中经常遇到的问题。

它们都可以在请求处理过程中执行额外逻辑，但工作位置不一样。

| 对比 | Filter 过滤器 | Interceptor 拦截器 | AOP |
| --- | --- | --- | --- |
| 所属体系 | Servlet | Spring MVC | Spring AOP |
| 拦截范围 | Web 请求 | Controller 请求处理 | Spring Bean 方法调用 |
| 是否依赖 Spring Bean | 不一定 | 是 | 是 |
| 典型用途 | 跨域、请求过滤 | 登录校验、接口权限 | 日志、事务、耗时统计 |
| 作用位置 | Servlet 容器层 | Spring MVC 层 | 方法调用层 |

可以理解为：

![一次 HTTP 请求的典型处理链路](./assets/spring-aop/04-http.png)

注意：这是一个典型的执行位置示意。AOP 也可以作用于 Controller 或其他 Spring Bean，并不局限于 Service。

举个实际例子：

- 用户请求是否合法？Filter。
- 用户有没有访问某个接口的权限？Interceptor。
- 修改设备时记录操作日志？AOP。
- 修改设备时保证数据库事务？AOP + 事务管理器。

---

## 九、AOP 最终需要掌握什么？

我帮你把知识体系浓缩一下：

| 知识点 | 重要程度 | 需要理解什么 |
| --- | --- | --- |
| AOP 思想 | 核心 | 抽取公共功能 |
| Aspect | 核心 | 切面是什么 |
| Pointcut | 核心 | 选择增强哪些方法 |
| Advice | 核心 | 什么时候增强 |
| @Around | 核心 | 如何控制方法执行 |
| 代理对象 | 核心 | AOP 如何实现增强 |
| JDK / CGLIB | 进阶 | 代理生成机制 |
| @Pointcut | 进阶 | 复用切入点 |
| 自定义注解 | 进阶 | 精准控制增强范围 |
| AOP 执行原理 | 进阶 | Spring 如何创建和使用代理 |

## 十、我建议你用这个思路理解 Spring

到目前为止，我们已经学习了几个重要概念：

![Spring 核心知识之间的关系](./assets/spring-aop/05-spring.png)

这四个概念其实是连在一起的：

IoC 管对象，DI 管依赖，代理对象负责拦截调用，AOP 负责组织和实现横切增强。

我建议下一步学习 Spring Bean 生命周期，重点理解：

1. Spring 是什么时候创建 Bean 的？
2. Bean 创建之后，什么时候注入依赖？
3. AOP 代理对象是在 Bean 生命周期的哪个阶段创建的？
4. 为什么 Controller 最终拿到的可能不是原始对象，而是代理对象？

这几个问题理解之后，你对 Spring 的底层运行机制就会有比较完整的认识。

---

如果你愿意，我可以：

- Explain how @Around advice works with proceed()
- Describe how to use custom annotations for selective AOP
- Outline common pitfalls and limitations of Spring AOP
