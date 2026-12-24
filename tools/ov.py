import duckdb,requests,re
B="https://overturemaps-us-west-2.s3.amazonaws.com/"
rel=sorted(re.findall(r"<Prefix>release/([^/<]+)/</Prefix>",requests.get(B+"?list-type=2&prefix=release/&delimiter=/").text))[-1]   # newest release
k=re.findall(r'<Key>([^<]+parquet)</Key>',requests.get(B+f"?list-type=2&prefix=release/{rel}/theme=places/type=place/").text)
print(len(k))
c=duckdb.connect();c.execute("install httpfs;load httpfs;install spatial;load spatial;set threads=16;")
print(c.sql(f"describe select * from read_parquet('{B+k[0]}')"))
c.execute(f"""copy (select id,names.primary as name,basic_category bcat,taxonomy.primary cat,confidence,operating_status,brand.names.primary brand,addresses[1].freeform addr,ST_X(geometry) x,ST_Y(geometry) y, list_transform(sources,lambda s:s.dataset) src
from read_parquet({[B+x for x in k]})
where bbox.xmin between -74.03 and -73.90 and bbox.ymin between 40.68 and 40.885) to 'overture/places.parquet'""")
print(c.sql("select operating_status,count(*),avg(confidence) from 'overture/places.parquet' group by 1"))
