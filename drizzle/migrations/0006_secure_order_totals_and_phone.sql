CREATE OR REPLACE FUNCTION public.place_order(_customer_name text, _customer_phone text, _mode order_mode, _address text, _delivery_fee numeric, _items jsonb, _notes text DEFAULT NULL::text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id UUID;
  v_subtotal NUMERIC(10,2) := 0;
  v_total NUMERIC(10,2);
  v_delivery_fee NUMERIC(10,2);
  v_city TEXT;
  v_phone TEXT;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
BEGIN
  IF _customer_name IS NULL OR length(trim(_customer_name)) < 2 OR length(trim(_customer_name)) > 120 THEN
    RAISE EXCEPTION 'Informe um nome válido de 2 a 120 caracteres';
  END IF;

  v_phone := regexp_replace(COALESCE(_customer_phone, ''), '\D', '', 'g');
  IF length(v_phone) NOT IN (10, 11)
     OR left(v_phone, 1) = '0'
     OR substring(v_phone FROM 2 FOR 1) = '0'
     OR (length(v_phone) = 11 AND substring(v_phone FROM 3 FOR 1) <> '9') THEN
    RAISE EXCEPTION 'Informe um telefone brasileiro válido com DDD';
  END IF;

  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Carrinho vazio';
  END IF;

  IF _mode = 'retirada'::order_mode THEN
    v_delivery_fee := 0;
  ELSE
    v_city := lower(trim(regexp_replace(COALESCE(_address, ''), '^.*—\s*', '')));
    v_delivery_fee := CASE v_city
      WHEN 'cachoeira' THEN 7
      WHEN 'são félix' THEN 8
      WHEN 'capoeiruçu' THEN 20
      WHEN 'muritiba' THEN 20
      ELSE NULL
    END;
    IF v_delivery_fee IS NULL THEN
      RAISE EXCEPTION 'Selecione uma cidade de entrega válida';
    END IF;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Quantidade inválida no carrinho';
    END IF;

    SELECT id, name, price, stock, active INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::UUID;
    IF NOT FOUND OR NOT v_product.active THEN
      RAISE EXCEPTION 'Produto % não encontrado ou indisponível', v_item->>'product_id';
    END IF;
    IF v_product.stock < v_qty THEN
      RAISE EXCEPTION 'Estoque insuficiente para %', v_product.name;
    END IF;
    v_subtotal := v_subtotal + (v_product.price * v_qty);
  END LOOP;

  v_total := v_subtotal + v_delivery_fee;

  INSERT INTO public.orders (customer_name, customer_phone, mode, address, subtotal, delivery_fee, total, notes)
  VALUES (trim(_customer_name), v_phone, _mode, _address, v_subtotal, v_delivery_fee, v_total, _notes)
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    SELECT id, name, price INTO v_product
      FROM public.products WHERE id = (v_item->>'product_id')::UUID;

    INSERT INTO public.order_items (order_id, product_id, product_name, unit_price, quantity)
    VALUES (v_order_id, v_product.id, v_product.name, v_product.price, v_qty);
  END LOOP;

  RETURN v_order_id;
END;
$function$;

COMMENT ON FUNCTION public.place_order(text,text,public.order_mode,text,numeric,jsonb,text) IS 'Creates an order with server-derived product prices, city delivery fee and total. The _delivery_fee argument is retained for compatibility and intentionally ignored.';