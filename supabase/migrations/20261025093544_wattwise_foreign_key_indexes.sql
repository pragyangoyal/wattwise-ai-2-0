-- Cover property/owner foreign keys in their declared order, plus tariff slabs.
do $$ declare tbl text; begin
foreach tbl in array array['property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','energy_estimates','simulations','recommendations','forecasts','replacement_comparisons','ai_conversations'] loop
execute format('create index %I on public.%I(property_id,user_id,created_at desc)',tbl||'_property_owner_fk_idx',tbl);
end loop; end $$;
create index tariff_slabs_parent_owner_fk_idx on public.tariff_slabs(tariff_profile_id,user_id);
