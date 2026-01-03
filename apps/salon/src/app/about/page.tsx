import { viewport } from "../viewport";

export { viewport };

export default function AboutPage() {
  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">О нас</h1>
      <p className="text-lg mb-6">
        LumiApp - это современный салон красоты, где мы стремимся предоставить нашим клиентам
        лучшие услуги в области красоты и ухода за собой.
      </p>
      <p className="text-lg mb-8">
        Наш салон оснащен современным оборудованием, а наши специалисты регулярно
        повышают свою квалификацию, чтобы быть в курсе последних тенденций и технологий.
      </p>
      <div className="p-6 bg-muted rounded-lg">
        <p className="text-center text-muted-foreground">
          Страница находится в разработке
        </p>
      </div>
    </div>
  );
} 