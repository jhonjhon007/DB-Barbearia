-- DB Barbearia — 05: índices das chaves estrangeiras (recomendação do advisor de performance)
create index if not exists appointment_payments_method_idx on public.appointment_payments (payment_method_id);
create index if not exists appointments_service_idx on public.appointments (service_id);
create index if not exists blocked_times_professional_idx on public.blocked_times (professional_id);
create index if not exists business_hour_breaks_weekday_idx on public.business_hour_breaks (weekday);
create index if not exists cash_closings_closed_by_idx on public.cash_closings (closed_by);
create index if not exists financial_transactions_category_idx on public.financial_transactions (category_id);
create index if not exists financial_transactions_method_idx on public.financial_transactions (payment_method_id);
create index if not exists inventory_movements_customer_idx on public.inventory_movements (customer_id);
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_supplier_idx on public.products (supplier_id);
create index if not exists services_category_idx on public.services (category_id);
