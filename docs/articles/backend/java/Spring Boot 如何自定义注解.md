---
title: "Spring Boot 如何自定义注解？"
date: 2026-11-29 23:31:12
---

# Spring Boot 如何自定义注解？

先理解一个核心思想：

自定义注解，本质上就是自己定义一个标记或配置，然后让程序识别这个标记，并执行对应逻辑。

比如，在高速公路管控系统中，你可能有很多业务方法：

- 新增设备
- 修改设备
- 删除设备
- 创建管控方案

你希望给某些方法加上 `@OperationLog`，程序就自动记录操作日志，而不需要每个方法都手动写日志代码。

这就是自定义注解最典型的用途。

## 一、先学会定义一个注解

Java 使用 `@interface` 定义注解。

例如，定义一个操作日志注解：

```java

import java.lang.annotation.*;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface OperationLog {

    String value() default "";

    String module() default "系统管理";
}
```

我们逐个解释。

| 代码 | 含义 |
| --- | --- |
| `@interface` | 声明这是一个注解 |
| `@Target` | 限定注解可以用在哪里 |
| `@Retention` | 指定注解保留到什么时候 |
| `String value()` | 定义注解的属性 |
| `default` | 设置属性的默认值 |

#### 1. @Target：注解可以放在哪里？

常见取值：

| 取值 | 用途 |
| --- | --- |
| `ElementType.TYPE` | 类、接口 |
| `ElementType.METHOD` | 方法 |
| `ElementType.FIELD` | 字段 |
| `ElementType.PARAMETER` | 参数 |
| `ElementType.CONSTRUCTOR` | 构造方法 |

例如：

```java
@Target(ElementType.METHOD)
```

表示这个注解只能放在方法上。

#### 2. @Retention：注解保留到什么时候？

| 取值 | 含义 |
| --- | --- |
| `SOURCE` | 只在源代码中存在，编译后消失 |
| `CLASS` | 保留在 class 文件中，运行时通常无法通过反射读取 |
| `RUNTIME` | 运行时仍然存在，可以通过反射读取 |

Spring Boot 自定义注解通常使用 `RUNTIME`，因为 Spring 需要在运行时识别它。

#### 3. 注解属性怎么定义？

```java
String value() default "";
String module() default "系统管理";
int level() default 1;
boolean enabled() default true;
```

注意：注解属性不是普通成员变量，而是类似方法的声明。

使用时：

```java
@OperationLog(
    value = "新增设备",
    module = "设备管理"
)
public void addDevice() {
}
```

如果注解只有一个叫 `value` 的属性，也可以省略属性名：

```java
@OperationLog("新增设备")
```

---

## 二、让自定义注解真正发挥作用：结合 AOP

这里有一个非常重要的知识点：

定义注解，并不代表程序就会自动执行某些功能。

比如：

```java
@OperationLog("新增设备")
public void addDevice() {
    System.out.println("新增设备");
}
```

这段代码只是给方法贴了一个标签。

Java 不会因为你写了 `@OperationLog`，就自动记录日志。

我们还需要编写一个处理器，让 Spring AOP 识别这个注解，并执行对应逻辑。

#### 第一步：定义注解

前面已经定义过：

```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface OperationLog {

    String value() default "";

    String module() default "系统管理";
}
```

#### 第二步：编写 AOP 切面

```java

import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Slf4j
@Aspect
@Component
public class OperationLogAspect {

    @Around("@annotation(operationLog)")
    public Object around(
            ProceedingJoinPoint joinPoint,
            OperationLog operationLog) throws Throwable {

        // 获取注解中的属性
        String operation = operationLog.value();
        String module = operationLog.module();

        // 记录开始时间
        long start = System.currentTimeMillis();

        try {
            // 执行原来的业务方法
            Object result = joinPoint.proceed();

            // 业务执行成功
            log.info("模块：{}，操作：{}，执行成功",
                    module, operation);

            return result;

        } catch (Throwable e) {
            log.error("模块：{}，操作：{}，执行失败",
                    module, operation, e);
            throw e;

        } finally {
            long cost = System.currentTimeMillis() - start;
            log.info("执行耗时：{}ms", cost);
        }
    }
}
```

重点理解这一行：

```java
@Around("@annotation(operationLog)")
```

它表示：

找到带有 `@OperationLog` 注解的方法，并在这些方法执行前后进行增强。

这里的 `operationLog` 是方法参数，Spring AOP 会把目标方法上的注解实例传进来。

所以我们可以通过：

```java
operationLog.value()
operationLog.module()
```

获取注解中配置的内容。

#### 第三步：在业务方法上使用

```java
@Service
public class DeviceService {

    @OperationLog(
        value = "新增设备",
        module = "设备管理"
    )
    public void addDevice() {
        System.out.println("正在新增设备...");
    }

    @OperationLog(
        value = "删除设备",
        module = "设备管理"
    )
    public void deleteDevice() {
        System.out.println("正在删除设备...");
    }

    public void queryDevice() {
        System.out.println("查询设备...");
    }
}
```

调用 `addDevice()` 时，AOP 会自动执行增强逻辑。

调用 `queryDevice()` 时，因为没有注解，所以不会触发这个切面。

#### 第四步：需要什么依赖？

如果项目还没有引入 Spring AOP，需要添加：

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-aop</artifactId>
</dependency>
```

## 三、整个执行过程到底发生了什么？

![自定义注解 + AOP 执行流程](./assets/spring-boot/01-aop.png)

你可以看到，这里面其实结合了我们之前学过的三个知识：

- 自定义注解：给方法添加标记和配置。
- AOP：识别标记并执行增强逻辑。
- 代理对象：拦截方法调用，让增强逻辑有机会执行。

## 四、除了 AOP，自定义注解还能怎么用？

自定义注解并不一定要结合 AOP。

还有一种常见方式：通过 Java 反射读取注解。

例如：

```java
@OperationLog(value = "新增设备", module = "设备管理")
public void addDevice() {
}
```

我们可以自己读取它：

```java
Method method = DeviceService.class
        .getMethod("addDevice");

OperationLog annotation =
        method.getAnnotation(OperationLog.class);

if (annotation != null) {
    System.out.println(annotation.value());
    System.out.println(annotation.module());
}
```

输出：

```text
新增设备
设备管理
```

两种方式的区别：

| 方式 | 适合场景 |
| --- | --- |
| 反射读取注解 | 自己读取配置、扫描类和方法 |
| AOP 处理注解 | 自动增强方法，例如日志、权限、耗时统计 |
| Spring 条件注解 | 控制 Bean 是否创建，例如 `@ConditionalOnProperty` |

## 五、实际开发中什么时候需要自定义注解？

结合你的高速公路管控业务，可以考虑这些场景：

| 自定义注解 | 用途 |
| --- | --- |
| `@OperationLog` | 自动记录设备操作日志 |
| `@RequirePermission` | 判断用户是否有管控权限 |
| `@DataScope` | 根据用户权限限制数据范围 |
| `@SensitiveField` | 标记需要脱敏的字段 |
| `@RepeatSubmit` | 防止重复提交管控指令 |
| `@TrafficControl` | 标记需要执行特殊管控处理的方法 |

注意：这些注解都需要配套的 AOP、拦截器、序列化处理器等实现逻辑，单独定义注解并不会产生这些功能。

---

最后记住一个公式：

自定义注解 = 定义注解 + 使用注解 + 编写处理逻辑。

如果你已经理解了前面讲的 AOP，那么自定义注解就很好理解了：它相当于给 AOP 提供了一个更灵活的触发条件。

---

如果你愿意，我可以：

- 示例：编写一个新注解并结合AOP处理
- 扩展：讲解自定义注解结合Spring条件注解的使用场景
- 指导：如何通过反射扫描特定注解并自动注册处理器
