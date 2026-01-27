-- CreateFunction
CREATE OR REPLACE FUNCTION update_location_column()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
    ELSE
        NEW.location = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateTrigger
DROP TRIGGER IF EXISTS trigger_update_location ON "webcams";
CREATE TRIGGER trigger_update_location
BEFORE INSERT OR UPDATE OF "latitude", "longitude"
ON "webcams"
FOR EACH ROW
EXECUTE FUNCTION update_location_column();
