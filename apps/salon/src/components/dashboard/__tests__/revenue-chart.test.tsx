/**
 * @jest-environment jsdom
 */

import { describe, it, expect } from '@jest/globals';
import { render, screen } from '@/lib/test-utils';
import { RevenueChart } from '../revenue-chart';
import { mockRevenueData } from '@/lib/test-utils';

describe('RevenueChart', () => {
  it('должен отображать заголовок', () => {
    render(<RevenueChart data={mockRevenueData} title="Тестовый график" />);
    expect(screen.getByText('Тестовый график')).toBeInTheDocument();
  });

  it('должен отображать общую статистику', () => {
    render(<RevenueChart data={mockRevenueData} />);
    
    // Проверяем что отображается общая сумма
    const totalRevenue = mockRevenueData.reduce((sum, item) => sum + item.revenue, 0);
    expect(screen.getByText(new RegExp(totalRevenue.toString()))).toBeInTheDocument();
  });

  it('должен отображать количество записей', () => {
    render(<RevenueChart data={mockRevenueData} />);
    
    const totalAppointments = mockRevenueData.reduce((sum, item) => sum + item.appointments, 0);
    expect(screen.getByText(new RegExp(`${totalAppointments} записей`))).toBeInTheDocument();
  });

  it('должен обрабатывать пустые данные', () => {
    render(<RevenueChart data={[]} />);
    expect(screen.getByText('Доходы')).toBeInTheDocument();
  });
});
