import { viewport } from "../viewport";

export { viewport };

export default function ContactPage() {
  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Контакты</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Наши контактные данные</h2>
          <ul className="space-y-3">
            <li>
              <span className="font-medium">Адрес:</span> г. Москва, ул. Примерная, д. 123
            </li>
            <li>
              <span className="font-medium">Телефон:</span> +7 (123) 456-78-90
            </li>
            <li>
              <span className="font-medium">Email:</span> info@lumiapp.ru
            </li>
            <li>
              <span className="font-medium">Режим работы:</span> Пн-Пт: 9:00-20:00, Сб-Вс: 10:00-18:00
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-semibold mb-4">Свяжитесь с нами</h2>
          <div className="p-6 bg-muted rounded-lg">
            <p className="text-center text-muted-foreground">
              Форма обратной связи находится в разработке
            </p>
          </div>
        </div>
      </div>
    </div>
  );
} 