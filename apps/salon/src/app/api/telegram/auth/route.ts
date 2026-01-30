import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { User, UserRole } from "@/generated/client";
import { isEncrypted, decrypt } from "@/lib/encryption";
import { rateLimiters } from "@/lib/rate-limiter";
import { logger } from '@/lib/production-logger';


interface UserWithEmployee extends User {
  employee: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    // ... другие поля
  } | null;
}

async function handlePost(req: NextRequest) {
  logger.info("Telegram auth API called");

  try {
    // Проверяем, является ли это запросом на связывание сотрудника
    const url = new URL(req.url);
    const urlTelegramId = url.searchParams.get("telegramId");
    const linkEmployee = url.searchParams.get("linkEmployee") === "true";

    // Если это запрос на связывание сотрудника с существующим пользователем
    if (urlTelegramId && linkEmployee) {
      logger.info(`POST request to link employee for telegramId: ${urlTelegramId}`);

      // Находим пользователя
      const user = await prisma.user.findFirst({
        where: { telegramId: urlTelegramId },
        include: {
          employee: true
        }
      }) as UserWithEmployee | null;

      if (!user) {
        return NextResponse.json(
          { error: "Пользователь не найден" },
          { status: 404 }
        );
      }

      // Если это не сотрудник, возвращаем ошибку
      if (user.role !== "EMPLOYEE") {
        return NextResponse.json(
          { error: "Пользователь не является сотрудником" },
          { status: 400 }
        );
      }

      // Если у пользователя уже есть связанный сотрудник, возвращаем успех
      if (user.employee) {
        return NextResponse.json({
          success: true,
          message: "Пользователь уже связан с сотрудником",
          user: {
            id: user.id,
            role: user.role,
            name: user.name,
            employee: {
              id: user.employee.id,
              name: user.employee.name
            }
          }
        });
      }

      // Пытаемся найти подходящую запись сотрудника
      let employee = null;

      // Сначала ищем по телефону или email
      if (user.phone || user.email) {
        employee = await prisma.employee.findFirst({
          where: {
            OR: [
              user.phone ? { phone: user.phone, userId: null } : {},
              user.email ? { email: user.email, userId: null } : {}
            ]
          }
        });
      }

      // Если нашли сотрудника, связываем его с пользователем
      if (employee) {
        logger.info(`Found matching employee record with id: ${employee.id}`);

        await prisma.employee.update({
          where: { id: employee.id },
          data: { userId: user.id }
        });

        logger.info(`Linked employee with user: ${user.id}`);

        const updatedUser = await prisma.user.findUnique({
          where: { id: user.id },
          include: { employee: true }
        }) as UserWithEmployee | null;

        return NextResponse.json({
          success: true,
          message: "Сотрудник успешно связан с пользователем",
          user: {
            id: updatedUser?.id || user.id,
            name: updatedUser?.name || user.name,
            role: updatedUser?.role || user.role,
            employee: updatedUser?.employee ? {
              id: updatedUser.employee.id,
              name: updatedUser.employee.name
            } : null
          }
        });
      } else {
        // Не нашли подходящего сотрудника, ищем любого свободного
        const availableEmployee = await prisma.employee.findFirst({
          where: { userId: null }
        });

        if (availableEmployee) {
          logger.info(`Found available employee with id: ${availableEmployee.id}`);

          await prisma.employee.update({
            where: { id: availableEmployee.id },
            data: { userId: user.id }
          });

          logger.info(`Linked available employee with user: ${user.id}`);

          const updatedUser = await prisma.user.findUnique({
            where: { id: user.id },
            include: { employee: true }
          }) as UserWithEmployee | null;

          return NextResponse.json({
            success: true,
            message: "Сотрудник успешно связан с пользователем",
            user: {
              id: updatedUser?.id || user.id,
              name: updatedUser?.name || user.name,
              role: updatedUser?.role || user.role,
              employee: updatedUser?.employee ? {
                id: updatedUser.employee.id,
                name: updatedUser.employee.name
              } : null
            }
          });
        } else {
          // Не нашли свободного сотрудника, создаем нового
          try {
            const salon = await prisma.salon.findFirst();

            if (!salon) {
              return NextResponse.json(
                { error: "Салон не найден, невозможно создать сотрудника" },
                { status: 400 }
              );
            }

            const newEmployee = await prisma.employee.create({
              data: {
                name: user.name || "Сотрудник",
                position: "Сотрудник",
                phone: user.phone,
                email: user.email,
                employeeSalons: {
                  create: { salonId: salon.id }
                },
                userId: user.id
              }
            });

            logger.info(`Created new employee record with id: ${newEmployee.id}`);

            return NextResponse.json({
              success: true,
              message: "Создан новый сотрудник и связан с пользователем",
              user: {
                id: user.id,
                name: user.name,
                role: user.role,
                employee: {
                  id: newEmployee.id,
                  name: newEmployee.name
                }
              }
            });
          } catch (error) {
            logger.error("Error creating employee record:", error);
            return NextResponse.json(
              { error: "Ошибка при создании сотрудника", details: String(error) },
              { status: 500 }
            );
          }
        }
      }
    }

    // Обычный POST запрос для авторизации
    const body = await req.json();
    logger.info("Request body:", JSON.stringify(body));

    const { telegramId, firstName, lastName, username, phone } = body;

    if (!telegramId) {
      logger.info("Error: Telegram ID обязателен");
      return NextResponse.json(
        { error: "Telegram ID обязателен" },
        { status: 400 }
      );
    }

    // Преобразовываем telegramId к строке, если это необходимо
    const telegramIdStr = String(telegramId);
    logger.info(`Looking for user with telegramId: ${telegramIdStr} (type: ${typeof telegramIdStr})`);

    // Проверяем, существует ли пользователь с таким telegramId
    let user = await prisma.user.findFirst({
      where: { telegramId: telegramIdStr },
      include: {
        employee: true // Получаем связанного сотрудника, если есть
      }
    }) as UserWithEmployee | null;

    if (user) {
      logger.info(`User found: ${user.id}, ${user.name}, role: ${user.role}`);

      // Проверяем, является ли пользователь сотрудником (role=EMPLOYEE), но запись в таблице employee отсутствует
      // Это может быть, если админ добавил сотрудника, но пользователь еще не авторизовался
      if (user.role === "EMPLOYEE" && !user.employee) {
        logger.info("Employee role detected but no employee record found");

        // Find employee record by phone or email
        let employee = null;

        if (user.phone) {
          logger.info(`Searching for employee with phone ${user.phone}`);
          employee = await prisma.employee.findFirst({
            where: {
              phone: user.phone,
              userId: null
            }
          });
        }

        // If no match by phone, try by email
        if (!employee && user.email) {
          logger.info(`Searching for employee with email ${user.email}`);
          employee = await prisma.employee.findFirst({
            where: {
              email: user.email,
              userId: null
            }
          });
        }

        if (employee) {
          logger.info(`Found matching employee record with id: ${employee.id}`);

          // Link employee with user
          await prisma.employee.update({
            where: { id: employee.id },
            data: { userId: user.id }
          });

          logger.info(`Linked employee with user: ${user.id}`);
        } else {
          logger.info("No matching employee record found for linking");

          // Try to find any available unlinked employee record
          const availableEmployee = await prisma.employee.findFirst({
            where: {
              userId: null
            }
          });

          if (availableEmployee) {
            logger.info(`Found available unlinked employee: ${availableEmployee.id}`);

            // Update user contact info if needed
            if (!user.phone && availableEmployee.phone) {
              await prisma.user.update({
                where: { id: user.id },
                data: { phone: availableEmployee.phone }
              });
              logger.info(`Updated user phone to match employee: ${availableEmployee.phone}`);
            }

            if (!user.email && availableEmployee.email) {
              await prisma.user.update({
                where: { id: user.id },
                data: { email: availableEmployee.email }
              });
              logger.info(`Updated user email to match employee: ${availableEmployee.email}`);
            }

            // Link the employee with user
            await prisma.employee.update({
              where: { id: availableEmployee.id },
              data: { userId: user.id }
            });

            logger.info(`Linked available employee ${availableEmployee.id} to user ${user.id}`);
          }
        }
      }

      // Если пользователь существует, возвращаем успех
      return NextResponse.json({
        success: true,
        message: "Пользователь успешно авторизован",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          telegramId: user.telegramId,
          role: user.role
        }
      });
    }

    logger.info("User not found by telegramId");

    // Проверяем, существует ли пользователь с таким номером телефона (если указан)
    if (phone) {
      logger.info(`Checking by phone: ${phone}`);

      // Загружаем всех пользователей и делаем дешифрование вручную
      const allUsers = await prisma.user.findMany({
        include: {
          employee: true
        }
      });

      // Нормализуем телефон для поиска
      const normalizedPhone = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");

      // Создаем варианты телефона для поиска
      const phoneVariants = [
        normalizedPhone,
        normalizedPhone.startsWith("+") ? normalizedPhone.substring(1) : normalizedPhone,
        !normalizedPhone.startsWith("+") ? `+${normalizedPhone}` : normalizedPhone
      ].filter((v, i, a) => a.indexOf(v) === i); // Удаляем дубликаты

      // Ищем пользователя с подходящим номером телефона
      for (const currentUser of allUsers) {
        if (currentUser.phone) {
          let userPhone = currentUser.phone;

          // Проверяем, зашифрован ли телефон и дешифруем при необходимости
          if (isEncrypted(userPhone)) {
            userPhone = decrypt(userPhone) || "";
          }

          // Нормализуем телефон пользователя
          userPhone = userPhone.replace(/\s+/g, "").replace(/[^\d+]/g, "");

          // Проверяем, соответствует ли телефон одному из вариантов
          if (phoneVariants.some(variant => userPhone === variant)) {
            user = currentUser;
            logger.info(`User found by phone: ${user.id}, ${user.name}, phone: ${userPhone}`);

            // Обновляем существующего пользователя, добавляя telegramId
            const updatedUser = await prisma.user.update({
              where: { id: user.id },
              data: { telegramId },
              include: {
                employee: true
              }
            }) as UserWithEmployee;

            user = updatedUser;
            logger.info(`User updated with telegramId: ${telegramId}`);

            break;
          }
        }
      }

      // Продолжение существующего кода для обработки найденного пользователя
      if (user) {
        // Enhanced employee linking for existing users
        if (user.role === "EMPLOYEE") {
          logger.info("Processing employee role user found by phone");

          if (!user.employee) {
            logger.info("No employee record linked to this user");

            // Try to find a matching employee record
            const employee = await prisma.employee.findFirst({
              where: {
                OR: [
                  { phone: user.phone, userId: null },
                  { email: user.email || "", userId: null }
                ]
              }
            });

            if (employee) {
              logger.info(`Found matching employee record with id: ${employee.id}`);

              // Link the employee to the user
              await prisma.employee.update({
                where: { id: employee.id },
                data: { userId: user.id }
              });

              logger.info(`Linked employee record with user through phone/email match`);
            } else {
              logger.info("No matching employee records found, looking for any available employee");

              // Try to find any unlinked employee record
              const availableEmployee = await prisma.employee.findFirst({
                where: {
                  userId: null
                }
              });

              if (availableEmployee) {
                logger.info(`Found unlinked employee: ${availableEmployee.id}`);

                // Link the employee to the user
                await prisma.employee.update({
                  where: { id: availableEmployee.id },
                  data: { userId: user.id }
                });

                logger.info(`Linked available employee to user ${user.id}`);
              } else {
                logger.info("No available employee records found");
              }
            }
          } else {
            logger.info(`User already linked to employee record with id: ${user.employee.id}`);
          }

          // Reload user with freshly linked employee
          const reloadedUser = await prisma.user.findUnique({
            where: { id: user.id },
            include: { employee: true }
          }) as UserWithEmployee | null;

          if (reloadedUser) {
            user = reloadedUser;
          }
        }

        return NextResponse.json({
          success: true,
          message: "Телефон связан с Telegram аккаунтом",
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            telegramId: user.telegramId,
            role: user.role
          }
        });
      } else {
        // Проверяем, есть ли сотрудник с таким телефоном без связанного пользователя
        const employee = await prisma.employee.findFirst({
          where: {
            phone,
            userId: null
          }
        });

        if (employee) {
          logger.info(`Found employee record with phone ${phone}, creating user account`);

          // Создаем нового пользователя с ролью EMPLOYEE
          const newUser = await prisma.user.create({
            data: {
              name: employee.name,
              phone,
              telegramId,
              role: "EMPLOYEE" as UserRole
            }
          });

          // Связываем сотрудника с новым пользователем
          await prisma.employee.update({
            where: { id: employee.id },
            data: { userId: newUser.id }
          });

          logger.info(`Created new user and linked with employee: ${employee.id}`);

          return NextResponse.json({
            success: true,
            message: "Создан аккаунт сотрудника и связан с Telegram",
            user: {
              id: newUser.id,
              name: newUser.name,
              phone: newUser.phone,
              telegramId: newUser.telegramId,
              role: newUser.role
            }
          });
        }

        // Пользователь и сотрудник с таким телефоном не найдены - возвращаем статус 404
        return NextResponse.json(
          { error: "Пользователь с указанным номером телефона не найден" },
          { status: 404 }
        );
      }
    }

    // Если нет телефона для поиска, также возвращаем 404
    return NextResponse.json(
      { error: "Пользователь не найден" },
      { status: 404 }
    );

  } catch (error) {
    logger.error("Error in Telegram auth:", error);
    return NextResponse.json(
      { error: "Ошибка при обработке запроса", details: String(error) },
      { status: 500 }
    );
  }
}

export const POST = rateLimiters.strict(handlePost);

async function handleGet(req: NextRequest) {
  logger.info("[AUTH API] GET запрос к /api/telegram/auth начат");

  try {
    const url = new URL(req.url);
    const telegramId = url.searchParams.get("telegramId");

    logger.info(`[AUTH API] GET параметры: telegramId=${telegramId}, type=${typeof telegramId}`);
    logger.info(`[AUTH API] Полный URL запроса: ${req.url}`);

    if (!telegramId) {
      logger.info("[AUTH API] Отсутствует обязательный параметр telegramId");
      return NextResponse.json(
        { error: "Отсутствует telegramId" },
        { status: 400 }
      );
    }

    // Нормализация telegramId
    const telegramIdStr = String(telegramId).trim();
    logger.info(`[AUTH API] Нормализованный telegramId: ${telegramIdStr}`);

    // Создание возможных вариантов telegramId для поиска
    const telegramIdVariants = [
      telegramIdStr,
      telegramIdStr.split(":")[0], // Без части после двоеточия
      telegramIdStr.replace(/[^0-9]/g, "") // Только цифры
    ].filter(Boolean).filter((value, index, self) => self.indexOf(value) === index); // Уникальные значения

    logger.info(`[AUTH API] Варианты для поиска telegramId: ${JSON.stringify(telegramIdVariants)}`);

    // Ищем пользователя по вариантам telegramId
    let user = null;

    try {
      // Сначала ищем пользователя по вариантам telegramId
      user = await prisma.user.findFirst({
        where: {
          OR: telegramIdVariants.map(id => ({ telegramId: id }))
        },
        include: {
          employee: true
        }
      }) as UserWithEmployee | null;

      // Если пользователь не найден, проверяем все записи
      if (!user) {
        logger.info("[AUTH API] Пользователь не найден, пробуем ручной поиск");
        const allUsers = await prisma.user.findMany({
          where: { telegramId: { not: null } },
          include: {
            employee: true
          }
        });

        // Ищем среди всех пользователей тех, у которых telegramId соответствует любому из вариантов
        for (const currentUser of allUsers) {
          if (currentUser.telegramId) {
            // Проверяем совпадение после приведения к одному формату
            const normalizedStoredId = currentUser.telegramId.trim();
            if (telegramIdVariants.some(variant =>
              normalizedStoredId === variant ||
              normalizedStoredId.includes(variant) ||
              variant.includes(normalizedStoredId)
            )) {
              user = currentUser;
              logger.info(`[AUTH API] Найдено соответствие по частичному совпадению: ${currentUser.telegramId}`);
              break;
            }
          }
        }
      }
    } catch (searchError) {
      logger.error("[AUTH API] Ошибка при поиске пользователя:", searchError);
    }

    if (user) {
      logger.info(`[AUTH API] Пользователь найден: ${user.id}, ${user.name}, telegramId: ${user.telegramId}`);

      try {
        // Обновляем формат telegramId, если он отличается от запрашиваемого
        if (user.telegramId !== telegramIdStr) {
          logger.info(`[AUTH API] Обновление формата telegramId: ${user.telegramId} -> ${telegramIdStr}`);
          await prisma.user.update({
            where: { id: user.id },
            data: { telegramId: telegramIdStr }
          });
        }

        // Формируем и возвращаем ответ
        return NextResponse.json({
          success: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            telegramId: telegramIdStr,
            image: user.image,
            employee: user.employee ? {
              id: user.employee.id,
              name: user.employee.name
            } : null
          }
        });
      } catch (updateError) {
        logger.error("[AUTH API] Ошибка при обновлении telegramId пользователя:", updateError);
        // Продолжаем и возвращаем пользователя даже если не удалось обновить telegramId
        return NextResponse.json({
          success: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            telegramId: user.telegramId,
            image: user.image,
            employee: user.employee ? {
              id: user.employee.id,
              name: user.employee.name
            } : null
          }
        });
      }
    }

    // Если пользователь не найден, возвращаем сообщение об отсутствии пользователя
    logger.info(`[AUTH API] Пользователь не найден для telegramId: ${telegramIdStr}`);

    return NextResponse.json(
      { error: "Пользователь не найден", success: false },
      { status: 404 }
    );
  } catch (error) {
    logger.error("[AUTH API] Общая ошибка обработки запроса:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

export const GET = rateLimiters.strict(handleGet);
